'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import {
  Bot,
  CheckCircle2,
  Download,
  HelpCircle,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  agentRunSchema,
  agentRunsListSchema,
  type AgentRunRecord,
} from '@/contracts';
import { apiRequest, downloadAuthenticatedBlob } from '@/lib/api-client';
import { useCan } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  NotAvailableState,
  StatusChip,
} from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';

const EXAMPLE_PROMPTS = [
  'Find 25 dental clinics in Dhaka without websites, validate emails, and build an Excel export.',
  'Collect local restaurants in Chattogram with outdated websites and run four-state email verification.',
  'Discover private clinics in Sylhet with social-only presence and export valid emails to XLSX.',
];

const singleRunEnvelopeSchema = z.union([
  z.object({ run: agentRunSchema }).transform((v) => v.run),
  agentRunSchema,
]);

export default function PromptAgentWorkspace() {
  const canRun = useCan('agent:run');
  const toast = useToast();

  const [prompt, setPrompt] = useState('');
  const [planning, setPlanning] = useState(false);
  const [runs, setRuns] = useState<AgentRunRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);

  const [approveTarget, setApproveTarget] = useState<AgentRunRecord | null>(null);
  const [mutatingRunId, setMutatingRunId] = useState<string | null>(null);
  const [clarifyInputs, setClarifyInputs] = useState<Record<string, string>>({});
  const [clarifyGapMissing, setClarifyGapMissing] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptRef = useRef(0);

  const loadRuns = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    const res = await apiRequest('/agent/runs', {
      method: 'GET',
      schema: agentRunsListSchema,
    });
    if (res.ok && res.data) {
      setRuns(res.data);
    } else {
      setError(res.error);
      setRequestId(res.requestId);
    }
    if (!silent) setLoading(false);
  }, []);

  useEffect(() => {
    void loadRuns(false);
  }, [loadRuns]);

  // Poll with backoff only while a run is executing; stop strictly on unmount
  useEffect(() => {
    const active = runs.some((r) => r.status === 'APPROVED' || r.status === 'EXECUTING');
    if (!active) {
      attemptRef.current = 0;
      return;
    }

    let cancelled = false;
    const delay = Math.min(2000 * Math.pow(2, attemptRef.current), 15000);
    pollRef.current = setTimeout(async () => {
      if (cancelled) return;
      attemptRef.current += 1;
      await loadRuns(true);
    }, delay);

    return () => {
      cancelled = true;
      if (pollRef.current) {
        clearTimeout(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [runs, loadRuns]);

  const handlePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = prompt.trim();
    if (!canRun || planning || cleaned.length < 3) return;

    setPlanning(true);
    const res = await apiRequest('/agent/plan', {
      method: 'POST',
      body: { prompt: cleaned },
      schema: singleRunEnvelopeSchema,
    });
    setPlanning(false);

    if (res.ok && res.data) {
      setRuns((prev) => [res.data!, ...prev]);
      setPrompt('');
      toast.success('Agent plan generated. Review estimated cost and steps before approving.');
    } else {
      toast.error(res.error ?? 'Could not generate agent plan.');
    }
  };

  const handleApprove = async () => {
    if (!approveTarget || !canRun || mutatingRunId) return;
    setMutatingRunId(approveTarget.id);
    const res = await apiRequest(`/agent/${encodeURIComponent(approveTarget.id)}/approve`, {
      method: 'POST',
      schema: singleRunEnvelopeSchema,
    });
    setMutatingRunId(null);
    setApproveTarget(null);

    if (res.ok && res.data) {
      setRuns((prev) => prev.map((r) => (r.id === res.data!.id ? res.data! : r)));
      attemptRef.current = 0;
      toast.success('Agent plan approved and executed.');
    } else {
      toast.error(res.error ?? 'Could not approve agent plan.');
    }
  };

  const handleReject = async (runId: string) => {
    if (!canRun || mutatingRunId) return;
    setMutatingRunId(runId);
    const res = await apiRequest(`/agent/${encodeURIComponent(runId)}/reject`, {
      method: 'POST',
      schema: singleRunEnvelopeSchema,
    });
    setMutatingRunId(null);

    if (res.ok && res.data) {
      setRuns((prev) => prev.map((r) => (r.id === res.data!.id ? res.data! : r)));
      toast.info('Agent plan cancelled.');
    } else {
      toast.error(res.error ?? 'Could not cancel agent plan.');
    }
  };

  const handleClarify = async (runId: string) => {
    const answer = (clarifyInputs[runId] ?? '').trim();
    if (!canRun || !answer || mutatingRunId) return;
    setMutatingRunId(runId);
    setClarifyGapMissing(false);
    const res = await apiRequest(`/agent/${encodeURIComponent(runId)}/clarify`, {
      method: 'POST',
      body: { answer },
      schema: singleRunEnvelopeSchema,
    });
    setMutatingRunId(null);

    if (res.ok && res.data) {
      setRuns((prev) => prev.map((r) => (r.id === res.data!.id ? res.data! : r)));
      setClarifyInputs((prev) => ({ ...prev, [runId]: '' }));
      toast.success('Clarification submitted. Plan updated for approval.');
    } else if (res.status === 404 || res.status === 501) {
      setClarifyGapMissing(true);
    } else {
      toast.error(res.error ?? 'Could not submit clarification.');
    }
  };

  const handleDownloadExport = async (downloadUrl: string, key: string) => {
    if (downloadingKey) return;
    setDownloadingKey(key);
    const apiPath = downloadUrl.replace(/^\/api/, '');
    const res = await downloadAuthenticatedBlob(apiPath, `agent-export-${key}.xlsx`);
    setDownloadingKey(null);
    if (res.ok) {
      toast.success('Agent XLSX export downloaded.');
    } else {
      toast.error(res.error ?? 'Could not download export.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            Bounded Prompt Agent
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Describe the leads you want collected, verified, and exported. Every execution plan requires explicit human approval first.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => loadRuns(false)}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh Runs
        </Button>
      </div>

      {/* Explicit Hard Boundary Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-[#3525CD]/30 bg-[#F2EFFF] p-4 text-xs text-[#1B1B24]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#3525CD]" aria-hidden="true" />
        <div>
          <p className="font-semibold text-[#3525CD]">
            Hard Safety Boundary: The Prompt Agent can NEVER send outbound emails
          </p>
          <p className="mt-0.5 text-[#464555]">
            Allowed tools are limited to area discovery, enrichment, email validation, website auditing, and Excel export. Outbound sending always requires manual Draft Review and Campaign approval.
          </p>
        </div>
      </div>

      {/* Prompt Input Card */}
      {canRun ? (
        <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
          <form onSubmit={handlePlan} className="space-y-3">
            <label htmlFor="agent-prompt-input" className="block text-xs font-semibold text-[#1B1B24]">
              Task Instruction
            </label>
            <textarea
              id="agent-prompt-input"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Find 30 dental clinics in Banani, Dhaka without websites, verify email addresses, and prepare an XLSX export..."
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_PROMPTS.map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPrompt(chip)}
                    className="rounded-full border border-[#E3E0F4] bg-[#F8F7FC] px-2.5 py-1 text-[11px] font-medium text-[#464555] transition hover:border-[#3525CD] hover:text-[#3525CD]"
                  >
                    Example {idx + 1}
                  </button>
                ))}
              </div>
              <Button
                type="submit"
                variant="primary"
                disabled={prompt.trim().length < 3}
                loading={planning}
                loadingText="Planning..."
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Generate Plan Preview
              </Button>
            </div>
          </form>
        </section>
      ) : (
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4 text-xs text-[#464555]">
          Read-only Viewer mode: you can inspect past agent plans and runs, while Manager or Admin roles can create and approve new runs.
        </div>
      )}

      {clarifyGapMissing && (
        <NotAvailableState
          feature="Prompt agent clarifying-question replies"
          endpoint="POST /api/agent/:runId/clarify"
          gapId="GAP-F7-01"
        />
      )}

      {/* Agent Runs List */}
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} requestId={requestId} onRetry={() => loadRuns(false)} />
      ) : runs.length === 0 ? (
        <EmptyState
          title="No agent runs yet"
          description="Submit a plain-language lead generation task above to inspect a step-by-step plan and cost estimate."
        />
      ) : (
        <div className="space-y-4">
          {runs.map((run) => (
            <article
              key={run.id}
              className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Bot className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
                    <StatusChip
                      tone={
                        run.status === 'COMPLETED'
                          ? 'success'
                          : run.status === 'FAILED' || run.status === 'REJECTED'
                            ? 'danger'
                            : run.status === 'AWAITING_APPROVAL' || run.status === 'NEEDS_CLARIFICATION'
                              ? 'warning'
                              : 'info'
                      }
                      label={run.status.replace(/_/g, ' ')}
                    />
                    <span className="font-mono text-xs text-[#464555]">
                      Est. {run.estimatedLeadCount} leads • ${run.estimatedCostUsd.toFixed(3)} USD
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#1B1B24]">{run.prompt}</p>
                  <p className="text-[11px] text-[#464555]">
                    Model: <span className="font-mono">{run.llmProvider}/{run.llmModel}</span>
                    {run.createdAt ? ` • ${new Date(run.createdAt).toLocaleString()}` : ''}
                  </p>
                </div>

                {canRun && run.status === 'AWAITING_APPROVAL' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      loading={mutatingRunId === run.id}
                      onClick={() => setApproveTarget(run)}
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Approve &amp; Run
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={mutatingRunId === run.id}
                      onClick={() => handleReject(run.id)}
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel
                    </Button>
                  </div>
                )}
              </div>

              {/* Clarifying Question Reply */}
              {run.status === 'NEEDS_CLARIFICATION' && run.clarifyingQuestion && (
                <div className="rounded-lg border border-[#78350F]/30 bg-[#FEF3C7] p-4 space-y-3">
                  <div className="flex items-start gap-2 text-xs text-[#78350F]">
                    <HelpCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">Clarification needed before planning</p>
                      <p className="mt-0.5">{run.clarifyingQuestion}</p>
                    </div>
                  </div>
                  {canRun && (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <label htmlFor={`clarify-${run.id}`} className="sr-only">
                        Reply to clarifying question
                      </label>
                      <input
                        id={`clarify-${run.id}`}
                        type="text"
                        value={clarifyInputs[run.id] ?? ''}
                        onChange={(e) =>
                          setClarifyInputs((prev) => ({ ...prev, [run.id]: e.target.value }))
                        }
                        placeholder="e.g. Banani, Dhaka — dental clinics"
                        className="flex-1 rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-xs text-[#1B1B24]"
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        loading={mutatingRunId === run.id}
                        onClick={() => handleClarify(run.id)}
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        Reply
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Planned Steps */}
              {run.parsedPlan && run.parsedPlan.steps.length > 0 && (
                <div className="space-y-2">
                  <h2 className="text-xs font-semibold text-[#1B1B24]">Execution Plan Steps</h2>
                  <ol className="space-y-1.5">
                    {run.parsedPlan.steps.map((step, idx) => (
                      <li
                        key={`${step.tool}-${idx}`}
                        className="flex items-start gap-2 rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3 py-2 text-xs"
                      >
                        <span className="font-mono font-semibold text-[#3525CD]">{idx + 1}.</span>
                        <div>
                          <span className="font-mono font-semibold text-[#1B1B24]">{step.tool}</span>
                          {step.description && (
                            <span className="ml-2 text-[#464555]">{step.description}</span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Execution Results & Export Download */}
              {run.executionSummary && run.executionSummary.steps.length > 0 && (
                <div className="space-y-2 border-t border-[#E3E0F4] pt-3">
                  <h2 className="text-xs font-semibold text-[#1B1B24]">Step Results</h2>
                  <ul className="space-y-2">
                    {run.executionSummary.steps.map((st, idx) => (
                      <li
                        key={`${st.tool}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
                          <span className="font-mono font-semibold text-[#1B1B24]">{st.tool}</span>
                          {st.note && <span className="text-[#464555]">{st.note}</span>}
                          {typeof st.checked === 'number' && (
                            <span className="font-mono text-[#464555]">
                              ({st.checked} checked, {st.eligibleValidLeads ?? 0} valid)
                            </span>
                          )}
                        </div>
                        {st.downloadUrl && (
                          <Button
                            variant="primary"
                            size="sm"
                            loading={downloadingKey === `${run.id}-${idx}`}
                            loadingText="Downloading..."
                            onClick={() => handleDownloadExport(st.downloadUrl!, `${run.id}-${idx}`)}
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Download XLSX
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(approveTarget)}
        title="Approve and execute agent plan?"
        description={`This run estimates ${approveTarget?.estimatedLeadCount ?? 0} leads and ~$${(approveTarget?.estimatedCostUsd ?? 0).toFixed(3)} USD in API usage. It will never send outbound emails.`}
        confirmLabel="Approve & Execute"
        variant="primary"
        loading={Boolean(mutatingRunId)}
        onConfirm={handleApprove}
        onCancel={() => setApproveTarget(null)}
      />
    </div>
  );
}
