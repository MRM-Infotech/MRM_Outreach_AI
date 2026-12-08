'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import {
  AlertTriangle,
  ExternalLink,
  FileSearch,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { leadSchema, type LeadRecord } from '@/contracts';
import { runLeadAuditAction } from '@/actions/audit.actions';
import { auditService } from '@/services/audit.service';
import { useCan } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  StatusChip,
} from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';

const auditsListSchema = z.union([
  z.array(leadSchema),
  z.object({ data: z.array(leadSchema).default([]) }).transform((v) => v.data),
  z.object({ leads: z.array(leadSchema).default([]) }).transform((v) => v.leads),
]);

export function AnalysisHubView() {
  const canRunAudit = useCan('audits:run');
  const toast = useToast();

  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'' | 'high' | 'medium' | 'low'>('');
  const [runningLeadId, setRunningLeadId] = useState<string | null>(null);

  const loadAudits = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await auditService.listAudits();
    if (res.ok && res.data !== undefined) {
      const parsed = auditsListSchema.safeParse(res.data);
      if (parsed.success) {
        setLeads(parsed.data);
      } else {
        setError('Unexpected audit response format.');
        setRequestId(res.requestId);
      }
    } else {
      setError(res.error);
      setRequestId(res.requestId);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAudits();
  }, [loadAudits]);

  const handleRunFreshAudit = async (leadId: string, name: string) => {
    if (!canRunAudit || runningLeadId) return;
    setRunningLeadId(leadId);
    const res = await runLeadAuditAction(leadId, true);
    setRunningLeadId(null);

    if (res.ok) {
      toast.success(`Fresh AI website audit completed for ${name}.`);
      await loadAudits();
    } else {
      toast.error(res.error ?? 'Could not run AI website audit.');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (q) {
        const hay = [lead.businessName, lead.website, lead.city, lead.businessCategory]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (severityFilter) {
        const latest = lead.websiteAudits[0];
        if (!latest?.findings.some((f) => f.severity === severityFilter)) return false;
      }
      return true;
    });
  }, [leads, search, severityFilter]);

  const summary = useMemo(() => {
    let highFindings = 0;
    let scoreSum = 0;
    let scoreCount = 0;
    let missingHttps = 0;

    for (const l of leads) {
      const a = l.websiteAudits[0];
      if (!a) continue;
      highFindings += a.findings.filter((f) => f.severity === 'high').length;
      if (typeof a.performanceScore === 'number') {
        scoreSum += a.performanceScore;
        scoreCount += 1;
      }
      if (a.hasHttps === false) missingHttps += 1;
    }

    return {
      audited: leads.length,
      highFindings,
      avgPerf: scoreCount > 0 ? Math.round(scoreSum / scoreCount) : null,
      missingHttps,
    };
  }, [leads]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            AI Website Audits
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Inspect evidence-backed website gaps before drafting outreach emails. Viewing a report never re-triggers AI spending.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={loadAudits}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh Audits
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs font-medium text-[#464555]">Audited Websites</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#1B1B24]">{summary.audited}</p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs font-medium text-[#464555]">High-Severity Gaps</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#93000A]">{summary.highFindings}</p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs font-medium text-[#464555]">Avg Performance Score</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#3525CD]">
            {summary.avgPerf !== null ? `${summary.avgPerf}/100` : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs font-medium text-[#464555]">Missing HTTPS</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#78350F]">{summary.missingHttps}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E3E0F4] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#464555]"
            aria-hidden="true"
          />
          <label htmlFor="audit-search" className="sr-only">
            Search audited businesses
          </label>
          <input
            id="audit-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by business name, website, or city..."
            className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] py-2 pr-3 pl-9 text-sm text-[#1B1B24]"
          />
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="audit-severity-filter" className="text-xs font-medium text-[#464555]">
            Severity:
          </label>
          <select
            id="audit-severity-filter"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as '' | 'high' | 'medium' | 'low')}
            className="rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-xs text-[#1B1B24]"
          >
            <option value="">All findings</option>
            <option value="high">High severity</option>
            <option value="medium">Medium severity</option>
            <option value="low">Low severity</option>
          </select>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} requestId={requestId} onRetry={loadAudits} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No website audits found"
          description="Select a lead from the Leads Directory to run an evidence-backed website audit."
          action={
            <Link
              href="/leads"
              className="inline-flex min-h-[40px] items-center rounded-lg bg-[#3525CD] px-4 py-2 text-xs font-medium text-white hover:bg-[#2B1EB0]"
            >
              Browse Leads
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((lead) => {
            const latest = lead.websiteAudits[0];
            const findings = latest?.findings ?? [];
            return (
              <article
                key={lead.id}
                className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
                      <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
                        {lead.businessName}
                      </h2>
                      <StatusChip tone="info" label={`${findings.length} evidence items`} />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#464555]">
                      {lead.website && (
                        <a
                          href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#3525CD] hover:underline"
                        >
                          <span>{lead.website}</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                      {lead.city && <span>{lead.city}</span>}
                      {latest?.performanceScore !== null && latest?.performanceScore !== undefined && (
                        <span className="font-mono">Perf: {latest.performanceScore}</span>
                      )}
                      {latest?.seoScore !== null && latest?.seoScore !== undefined && (
                        <span className="font-mono">SEO: {latest.seoScore}</span>
                      )}
                    </div>
                  </div>

                  {/* Separated View Report vs Run Fresh Audit */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/analysis/${encodeURIComponent(lead.id)}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#3525CD] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#2B1EB0] sm:min-h-[34px]"
                    >
                      <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
                      View Report
                    </Link>
                    {canRunAudit && (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={runningLeadId === lead.id}
                        loadingText="Auditing..."
                        onClick={() => handleRunFreshAudit(lead.id, lead.businessName)}
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Run Fresh Audit
                      </Button>
                    )}
                    <Link
                      href={`/leads/${encodeURIComponent(lead.id)}`}
                      className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-xs font-medium text-[#1B1B24] hover:bg-[#F5F2FF] sm:min-h-[34px]"
                    >
                      Lead Detail
                    </Link>
                  </div>
                </div>

                {findings.length > 0 && (
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {findings.slice(0, 4).map((f, idx) => (
                      <div
                        key={f.id ?? f.evidenceId ?? idx}
                        className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#1B1B24]">{f.claim}</span>
                          <div className="flex items-center gap-1.5">
                            <StatusChip
                              tone={
                                f.severity === 'high'
                                  ? 'danger'
                                  : f.severity === 'medium'
                                    ? 'warning'
                                    : 'info'
                              }
                              label={f.severity.toUpperCase()}
                            />
                            {f.evidenceId && (
                              <span className="rounded bg-[#EAE6F4] px-1.5 py-0.5 font-mono text-[10px] text-[#464555]">
                                {f.evidenceId}
                              </span>
                            )}
                          </div>
                        </div>
                        {f.evidenceSnippet && (
                          <p className="mt-1 font-mono text-[11px] text-[#464555]">
                            {f.evidenceSnippet}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {latest?.hasHttps === false && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#93000A]">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Site does not enforce HTTPS
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
