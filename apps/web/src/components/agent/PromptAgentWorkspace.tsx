'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  FileSpreadsheet,
  Filter,
  Loader2,
  MailCheck,
  MapPin,
  PenTool,
  Play,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import {
  AgentRunRecord,
  AgentRunStatus,
  EXAMPLE_PROMPTS,
  FixedAgentTool,
  TOOL_METADATA,
} from '@/lib/agentTypes';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api').replace(
  /\/$/,
  '',
);

function extractApiError(payload: unknown, fallback: string): string {
  const data = payload as
    | { error?: string | { message?: string }; message?: string | string[] }
    | null
    | undefined;
  const raw =
    (typeof data?.error === 'object' && data.error !== null ? data.error.message : undefined) ??
    data?.message ??
    (typeof data?.error === 'string' ? data.error : undefined);
  if (typeof raw === 'string' && raw.trim().length > 0 && raw.length < 250) {
    return raw;
  }
  if (Array.isArray(raw) && typeof raw[0] === 'string') {
    return raw[0];
  }
  return fallback;
}

function ToolIcon({ tool }: { tool: FixedAgentTool }) {
  const cls = 'h-4 w-4';
  switch (tool) {
    case 'search_places':
      return <Search className={cls} />;
    case 'read_excel':
      return <FileSpreadsheet className={cls} />;
    case 'enrich_leads':
      return <Sparkles className={cls} />;
    case 'validate_emails':
      return <MailCheck className={cls} />;
    case 'export_excel':
      return <Download className={cls} />;
    case 'draft_emails':
      return <PenTool className={cls} />;
  }
}

function StatusBadge({ status }: { status: AgentRunStatus }) {
  const styles: Record<AgentRunStatus, string> = {
    AWAITING_APPROVAL:
      'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800',
    NEEDS_CLARIFICATION:
      'bg-orange-50 text-orange-800 ring-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:ring-orange-800',
    APPROVED:
      'bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-800',
    EXECUTING:
      'bg-indigo-50 text-indigo-800 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800',
    COMPLETED:
      'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800',
    REJECTED:
      'bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700',
    FAILED:
      'bg-red-50 text-red-800 ring-red-200 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-800',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${styles[status]}`}
    >
      {(status === 'APPROVED' || status === 'EXECUTING') && (
        <Loader2 className="h-3 w-3 animate-spin" />
      )}
      {status === 'COMPLETED' && <CheckCircle2 className="h-3 w-3" />}
      {status === 'FAILED' && <XCircle className="h-3 w-3" />}
      {status === 'AWAITING_APPROVAL' && <Clock className="h-3 w-3" />}
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export default function PromptAgentWorkspace() {
  const [prompt, setPrompt] = useState('');
  const [activeRun, setActiveRun] = useState<AgentRunRecord | null>(null);
  const [isPlanning, setIsPlanning] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeRunId = activeRun?.id ?? null;
  const isPolling =
    activeRun?.status === 'APPROVED' || activeRun?.status === 'EXECUTING';

  // Poll backend while an approved plan is running in BullMQ
  useEffect(() => {
    if (!activeRunId || !isPolling) return;

    const controller = new AbortController();
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/agent/${activeRunId}`, {
          credentials: 'include',
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.agentRun) {
          setActiveRun(data.agentRun as AgentRunRecord);
        }
      } catch {
        // Ignore transient poll errors; next tick retries
      }
    }, 2500);

    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [activeRunId, isPolling]);

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (trimmed.length < 5 || isPlanning) return;

    setErrorMessage(null);
    setIsPlanning(true);

    try {
      const res = await fetch(`${API_BASE}/agent/plan`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: trimmed }),
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(extractApiError(payload, 'Could not generate an execution plan.'));
      }

      const data = await res.json();
      setActiveRun(data.agentRun as AgentRunRecord);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to parse prompt into a plan.',
      );
    } finally {
      setIsPlanning(false);
    }
  };

  const handleApprovePlan = async () => {
    if (!activeRun || isApproving || activeRun.status !== 'AWAITING_APPROVAL') return;

    setErrorMessage(null);
    setIsApproving(true);

    try {
      const res = await fetch(`${API_BASE}/agent/${activeRun.id}/approve`, {
        method: 'POST',
        credentials: 'include',
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(extractApiError(payload, 'Could not approve this execution plan.'));
      }

      setActiveRun((prev) =>
        prev ? { ...prev, status: 'APPROVED', approvedAt: new Date().toISOString() } : null,
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Approval request failed.');
    } finally {
      setIsApproving(false);
    }
  };

  const handleRejectPlan = async () => {
    if (!activeRun || isRejecting) return;

    setErrorMessage(null);
    setIsRejecting(true);

    try {
      const res = await fetch(`${API_BASE}/agent/${activeRun.id}/reject`, {
        method: 'POST',
        credentials: 'include',
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(extractApiError(payload, 'Could not reject this plan.'));
      }

      const data = await res.json();
      setActiveRun(data.agentRun as AgentRunRecord);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Rejection request failed.');
    } finally {
      setIsRejecting(false);
    }
  };

  const safeDownloadHref = useMemo(() => {
    const steps = activeRun?.executionSummary?.steps ?? [];
    const exportStep = steps.find(
      (s) =>
        typeof s.downloadUrl === 'string' &&
        s.downloadUrl.startsWith('/api/exports/'),
    );
    if (!exportStep?.downloadUrl) return null;
    return `${API_BASE.replace(/\/api$/, '')}${exportStep.downloadUrl}`;
  }, [activeRun]);

  const formattedCost = useMemo(() => {
    if (!activeRun) return '$0.00';
    const num = Number(activeRun.estimatedCostUsd ?? 0);
    return `$${Number.isFinite(num) ? num.toFixed(4) : '0.0000'}`;
  }, [activeRun]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="space-y-2 border-b border-zinc-200 pb-6 dark:border-zinc-800">
        <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          <Bot className="h-3.5 w-3.5" />
          <span>Bounded Prompt Agent · Human Approval Required</span>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Lead Research &amp; Outreach Planner
        </h1>
        <p className="max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
          Describe what businesses you want to collect, enrich, validate, or export. The agent
          builds a reviewable plan using only 6 fixed tools and never sends emails automatically.
        </p>
      </div>

      {/* Prompt Composer Card */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
        <form onSubmit={handleGeneratePlan} className="space-y-4">
          <div>
            <label
              htmlFor="agent-prompt"
              className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Plain-Language Instruction
            </label>
            <textarea
              id="agent-prompt"
              rows={3}
              maxLength={1200}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Find restaurants in Dhanmondi that have no website. Give me an Excel with name, phone, address and Facebook link, and mark which emails are valid."
              className="w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>

          {/* Starter Prompt Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-zinc-500">Examples:</span>
            {EXAMPLE_PROMPTS.map((item) => (
              <button
                key={item.title}
                type="button"
                onClick={() => setPrompt(item.prompt)}
                className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {item.title}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3 border-t border-zinc-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Preview only — nothing executes until you click Approve.</span>
            </div>

            <button
              type="submit"
              disabled={isPlanning || prompt.trim().length < 5}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {isPlanning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Generate Plan Preview
            </button>
          </div>
        </form>
      </section>

      {/* Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Plan Review & Approval Panel */}
      {activeRun && (
        <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
          {/* Top Bar */}
          <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
            <div>
              <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                Execution Plan Preview
              </h2>
              <p className="text-xs text-zinc-500">
                Parsed by {activeRun.llmProvider} / {activeRun.llmModel} · Run ID{' '}
                <span className="font-mono">{activeRun.id.slice(0, 8)}</span>
              </p>
            </div>
            <StatusBadge status={activeRun.status} />
          </div>

          {/* Clarification Needed Banner */}
          {activeRun.clarifyingQuestion && (
            <div className="flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-900 dark:border-orange-900/50 dark:bg-orange-950/40 dark:text-orange-200">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="space-y-1">
                <p className="font-semibold">Clarification or Safety Gate Triggered</p>
                <p>{activeRun.clarifyingQuestion}</p>
              </div>
            </div>
          )}

          {/* Plan Summary Metrics */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/40">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                <MapPin className="h-3.5 w-3.5" />
                <span>Location &amp; Category</span>
              </div>
              <p className="mt-1 truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {activeRun.parsedPlan.location ?? 'Any location'} ·{' '}
                {activeRun.parsedPlan.category ?? 'All categories'}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/40">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                <Filter className="h-3.5 w-3.5" />
                <span>Active Filters</span>
              </div>
              <p className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {[
                  activeRun.parsedPlan.filters?.noWebsiteOnly ? 'No Website' : null,
                  activeRun.parsedPlan.filters?.validEmailOnly ? 'Valid Email Only' : null,
                ]
                  .filter(Boolean)
                  .join(', ') || 'None'}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/40">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                <Users className="h-3.5 w-3.5" />
                <span>Estimated Leads</span>
              </div>
              <p className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                ~{activeRun.estimatedLeadCount.toLocaleString()}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/40">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                <DollarSign className="h-3.5 w-3.5" />
                <span>Estimated Cost</span>
              </div>
              <p className="mt-1 font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {formattedCost}
              </p>
            </div>
          </div>

          {/* Unsupported Fields Warning */}
          {activeRun.unsupportedFields.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
              <span className="font-semibold">Unsupported custom fields (will remain blank): </span>
              {activeRun.unsupportedFields.join(', ')}
            </div>
          )}

          {/* Fixed Tool Steps Timeline */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">
              Planned Fixed-Tool Sequence ({activeRun.parsedPlan.steps.length} steps)
            </h3>

            <ol className="space-y-2">
              {activeRun.parsedPlan.steps.map((step, idx) => {
                const meta = TOOL_METADATA[step.tool];
                return (
                  <li
                    key={`${step.tool}-${idx}`}
                    className="flex items-start gap-3 rounded-xl border border-zinc-200/90 bg-zinc-50/40 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/30"
                  >
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                      <ToolIcon tool={step.tool} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {idx + 1}. {meta?.label ?? step.tool}
                        </span>
                        <span className="rounded-full bg-zinc-200/70 px-2 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {step.tool}
                        </span>
                        <span className="text-xs text-zinc-500">{meta?.badge}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                        {step.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Human Approval Controls */}
          {activeRun.status === 'AWAITING_APPROVAL' && (
            <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900/60">
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Review the steps and estimated cost above. Any email outreach will remain in Drafts
                for separate human review.
              </p>
              <div className="flex shrink-0 items-center gap-2.5">
                <button
                  type="button"
                  disabled={isRejecting || isApproving}
                  onClick={handleRejectPlan}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  {isRejecting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  Reject
                </button>
                <button
                  type="button"
                  disabled={isApproving || isRejecting}
                  onClick={handleApprovePlan}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  {isApproving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  Approve &amp; Execute Plan
                </button>
              </div>
            </div>
          )}

          {/* Execution Results / Download Panel */}
          {activeRun.status === 'COMPLETED' && (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Approved Plan Completed</span>
                </div>
                {safeDownloadHref && (
                  <a
                    href={safeDownloadHref}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Exported XLSX
                  </a>
                )}
              </div>

              {activeRun.executionSummary?.steps && (
                <ul className="space-y-1.5 text-xs text-emerald-950/80 dark:text-emerald-200/80">
                  {activeRun.executionSummary.steps.map((step, i) => (
                    <li key={i} className="font-mono">
                      • [{step.tool ?? 'step'}] status: {step.status ?? 'ok'}
                      {typeof step.checked === 'number' ? ` · checked=${step.checked}` : ''}
                      {typeof step.eligibleValidLeads === 'number'
                        ? ` · drafts_eligible=${step.eligibleValidLeads} (sendTriggered=false)`
                        : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeRun.status === 'FAILED' && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
              <span className="font-semibold">Execution failed: </span>
              {activeRun.executionSummary?.error ?? 'An unexpected error occurred in the worker.'}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
