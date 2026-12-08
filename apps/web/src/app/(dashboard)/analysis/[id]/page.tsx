'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { leadSchema, type LeadRecord } from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { useCan } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  StatusChip,
} from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';

export default function AuditReportDetailPage() {
  const params = useParams();
  const leadId = typeof params?.id === 'string' ? params.id : '';
  const canRunAudit = useCan('audits:run');
  const toast = useToast();

  const [lead, setLead] = useState<LeadRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [runningFresh, setRunningFresh] = useState(false);

  // Read-only fetch: viewing a report NEVER calls POST forceFresh!
  const loadReport = useCallback(async () => {
    if (!leadId) return;
    setLoading(true);
    setError(null);
    const res = await apiRequest(`/leads/${encodeURIComponent(leadId)}`, {
      method: 'GET',
      schema: leadSchema,
    });
    if (res.ok && res.data) {
      setLead(res.data);
    } else {
      setError(res.error);
      setRequestId(res.requestId);
    }
    setLoading(false);
  }, [leadId]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleRunFreshAudit = async () => {
    if (!lead || !canRunAudit || runningFresh) return;
    setRunningFresh(true);
    const res = await apiRequest(`/ai-analysis/lead/${encodeURIComponent(lead.id)}`, {
      method: 'POST',
      body: { forceFresh: true },
    });
    setRunningFresh(false);
    if (res.ok) {
      toast.success('Fresh AI website audit completed.');
      await loadReport();
    } else {
      toast.error(res.error ?? 'Could not run fresh AI audit.');
    }
  };

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !lead) {
    return (
      <ErrorState
        message={error ?? 'Audit report could not be loaded.'}
        requestId={requestId}
        onRetry={loadReport}
      />
    );
  }

  const latestAudit = lead.websiteAudits[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            href="/analysis"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3525CD] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to AI Audits
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#3525CD]" aria-hidden="true" />
            <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
              Audit Report: {lead.businessName}
            </h1>
          </div>
          {lead.website && (
            <a
              href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-[#3525CD] hover:underline"
            >
              <span>{lead.website}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/email-studio"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E3E0F4] bg-white px-3.5 py-2 text-xs font-medium text-[#1B1B24] hover:bg-[#F5F2FF] sm:min-h-[34px]"
          >
            <Mail className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
            Open Draft Review
          </Link>
          {canRunAudit && (
            <Button
              variant="primary"
              size="sm"
              loading={runningFresh}
              loadingText="Running Fresh Audit..."
              onClick={handleRunFreshAudit}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Run Fresh Audit
            </Button>
          )}
        </div>
      </div>

      {!latestAudit ? (
        <EmptyState
          title="No audit recorded yet"
          description="Run an AI website audit to capture verifiable evidence snippets and severity-ranked website gaps."
          action={
            canRunAudit ? (
              <Button
                variant="primary"
                loading={runningFresh}
                loadingText="Running..."
                onClick={handleRunFreshAudit}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Run First Audit
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
              <p className="text-xs text-[#464555]">Performance Score</p>
              <p className="mt-1 font-headline text-2xl font-bold text-[#1B1B24]">
                {latestAudit.performanceScore ?? '—'}
              </p>
            </div>
            <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
              <p className="text-xs text-[#464555]">SEO Score</p>
              <p className="mt-1 font-headline text-2xl font-bold text-[#1B1B24]">
                {latestAudit.seoScore ?? '—'}
              </p>
            </div>
            <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
              <p className="text-xs text-[#464555]">Mobile Friendly</p>
              <p className="mt-1 text-base font-semibold text-[#1B1B24]">
                {latestAudit.mobileFriendly === null ? 'Unknown' : latestAudit.mobileFriendly ? 'Pass' : 'Fail'}
              </p>
            </div>
            <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
              <p className="text-xs text-[#464555]">HTTPS Enabled</p>
              <p className="mt-1 text-base font-semibold text-[#1B1B24]">
                {latestAudit.hasHttps === null ? 'Unknown' : latestAudit.hasHttps ? 'Yes' : 'No'}
              </p>
            </div>
          </div>

          {latestAudit.cleanedContentSummary && (
            <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
                <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
                  Executive Audit Summary
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-[#464555]">
                {latestAudit.cleanedContentSummary}
              </p>
            </section>
          )}

          <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
            <div>
              <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
                Website Gaps &amp; Linked Evidence ({latestAudit.findings.length})
              </h2>
              <p className="text-xs text-[#464555]">
                Every outreach claim must reference one of the verified evidence snippets below.
              </p>
            </div>

            {latestAudit.findings.length === 0 ? (
              <p className="text-xs text-[#464555]">No structured findings were extracted for this website.</p>
            ) : (
              <div className="space-y-3">
                {latestAudit.findings.map((finding, idx) => (
                  <article
                    key={finding.id ?? finding.evidenceId ?? idx}
                    id={finding.evidenceId ?? undefined}
                    className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#1B1B24]">{finding.claim}</h3>
                      <div className="flex items-center gap-2">
                        <StatusChip
                          tone={
                            finding.severity === 'high'
                              ? 'danger'
                              : finding.severity === 'medium'
                                ? 'warning'
                                : 'info'
                          }
                          label={`${finding.severity.toUpperCase()} severity`}
                        />
                        {finding.evidenceId && (
                          <span className="rounded bg-[#EAE6F4] px-2 py-0.5 font-mono text-xs text-[#1B1B24]">
                            Evidence ID: {finding.evidenceId}
                          </span>
                        )}
                      </div>
                    </div>

                    {finding.evidenceSnippet && (
                      <div className="rounded-md border border-[#E3E0F4] bg-white p-3">
                        <p className="text-[11px] font-medium text-[#464555]">Captured Evidence Snippet</p>
                        <p className="mt-1 font-mono text-xs text-[#1B1B24]">
                          {finding.evidenceSnippet}
                        </p>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
