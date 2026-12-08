'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Globe,
  HelpCircle,
  Mail,
  MailCheck,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  leadSchema,
  leadStatusSchema,
  websiteClassSchema,
  type LeadRecord,
  type LeadStatus,
  type WebsiteClass,
} from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { maskEmailForViewer, useCan } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
  StatusChip,
} from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';
import { EmailStatusBadge } from '@/components/leads/EmailStatusBadge';

const WEBSITE_CLASS_LABELS: Record<WebsiteClass, string> = {
  NO_WEBSITE: 'No Website',
  SOCIAL_ONLY: 'Social Only',
  BROKEN: 'Broken Website',
  OUTDATED: 'Outdated Website',
  FUNCTIONAL: 'Functional Website',
};

const QUALITY_CHECK_LABELS: Array<{
  key: 'reachable' | 'hasHttps' | 'hasMobileViewport' | 'hasClearCta' | 'hasSeoMeta' | 'fastLoad';
  label: string;
  detail: string;
}> = [
  { key: 'reachable', label: 'Reachable (HTTP 2xx)', detail: 'Homepage responds without connection errors' },
  { key: 'hasHttps', label: 'HTTPS / TLS', detail: 'Valid encrypted connection enabled' },
  { key: 'hasMobileViewport', label: 'Mobile Viewport', detail: 'Responsive meta viewport configured' },
  { key: 'hasClearCta', label: 'Clear Call-to-Action', detail: 'Contact link, phone, or booking action visible' },
  { key: 'hasSeoMeta', label: 'SEO Title & Description', detail: 'Core page title and meta description present' },
  { key: 'fastLoad', label: 'Fast Load Time', detail: 'Initial HTML response within performance target' },
];

export default function LeadDetailPage() {
  const params = useParams();
  const leadId = typeof params?.id === 'string' ? params.id : '';
  const toast = useToast();
  const canWrite = useCan('leads:write');
  const canSeeUnmaskedEmail = useCan('leads:email_unmasked');
  const canRunAudit = useCan('audits:run');

  const [lead, setLead] = useState<LeadRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [notFound, setNotFound] = useState(false);

  // Manual override fields (Manager/Admin)
  const [websiteClass, setWebsiteClass] = useState<WebsiteClass>('NO_WEBSITE');
  const [status, setStatus] = useState<string>('NEW');
  const [saving, setSaving] = useState(false);
  const [validatingEmail, setValidatingEmail] = useState(false);
  const [runningAudit, setRunningAudit] = useState(false);
  const [generatingDraft, setGeneratingDraft] = useState(false);

  const handleGenerateDraft = async () => {
    if (!lead || generatingDraft) return;
    setGeneratingDraft(true);
    const res = await apiRequest('/email-drafts/generate', {
      method: 'POST',
      body: { leadId: lead.id },
    });
    setGeneratingDraft(false);
    if (res.ok) {
      toast.success('Email draft generated! Open Draft Review to edit or approve.');
    } else {
      toast.error(res.error ?? 'Could not generate email draft.');
    }
  };

  const loadLead = useCallback(async () => {
    if (!leadId) return;
    setLoading(true);
    setError(null);
    setForbidden(false);
    setNotFound(false);

    const res = await apiRequest(`/leads/${encodeURIComponent(leadId)}`, {
      method: 'GET',
      schema: leadSchema,
    });

    if (res.ok && res.data) {
      setLead(res.data);
      setWebsiteClass(res.data.websiteClass);
      setStatus(res.data.status ?? 'NEW');
    } else if (res.status === 403) {
      setForbidden(true);
    } else if (res.status === 404) {
      setNotFound(true);
    } else {
      setError(res.error);
      setRequestId(res.requestId);
    }
    setLoading(false);
  }, [leadId]);

  useEffect(() => {
    void loadLead();
  }, [loadLead]);

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead || !canWrite || saving) return;
    setSaving(true);
    const res = await apiRequest(`/leads/${encodeURIComponent(lead.id)}`, {
      method: 'PATCH',
      body: { websiteClass, status },
      schema: leadSchema,
    });
    setSaving(false);

    if (res.ok && res.data) {
      setLead(res.data);
      toast.success('Lead classification and status updated.');
    } else {
      toast.error(res.error ?? 'Could not update lead.');
    }
  };

  const handleValidateEmail = async () => {
    if (!lead || !canWrite || validatingEmail) return;
    setValidatingEmail(true);
    const res = await apiRequest('/leads/validate-emails', {
      method: 'POST',
      body: { leadIds: [lead.id] },
    });
    setValidatingEmail(false);
    if (res.ok) {
      toast.success('Email check completed.');
      await loadLead();
    } else {
      toast.error(res.error ?? 'Email validation request failed.');
    }
  };

  const handleRunAudit = async () => {
    if (!lead || !canRunAudit || runningAudit) return;
    setRunningAudit(true);
    const res = await apiRequest(`/ai-analysis/lead/${encodeURIComponent(lead.id)}`, {
      method: 'POST',
      body: { forceFresh: true },
    });
    setRunningAudit(false);
    if (res.ok) {
      toast.success('Fresh AI website audit triggered.');
      await loadLead();
    } else {
      toast.error(res.error ?? 'Could not run AI website audit.');
    }
  };

  if (loading) return <LoadingSkeleton rows={6} />;
  if (forbidden) return <ForbiddenState />;
  if (notFound) {
    return (
      <EmptyState
        title="Lead not found"
        description="This lead may have been removed or belongs to another workspace."
        action={
          <Link
            href="/leads"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#3525CD] px-4 py-2 text-xs font-medium text-white hover:bg-[#2B1EB0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Leads
          </Link>
        }
      />
    );
  }
  if (error || !lead) {
    return (
      <ErrorState
        message={error ?? 'Failed to load lead details.'}
        requestId={requestId}
        onRetry={loadLead}
      />
    );
  }

  const displayEmail = canSeeUnmaskedEmail
    ? lead.businessEmail
    : maskEmailForViewer(lead.businessEmail);
  const provenanceEntries = Object.entries(lead.fieldSources ?? {});
  const latestAudit = lead.websiteAudits[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            href="/leads"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3525CD] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Leads Directory
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
              {lead.businessName}
            </h1>
            <StatusChip
              tone={
                lead.websiteClass === 'NO_WEBSITE' || lead.websiteClass === 'BROKEN'
                  ? 'warning'
                  : lead.websiteClass === 'FUNCTIONAL'
                    ? 'success'
                    : 'info'
              }
              label={WEBSITE_CLASS_LABELS[lead.websiteClass]}
            />
            <StatusChip tone="neutral" label={lead.status ?? 'NEW'} />
          </div>
          <p className="text-sm text-[#464555]">
            {lead.businessCategory ?? 'General Business'}
            {lead.city ? ` • ${lead.city}` : ''}
            {lead.country ? `, ${lead.country}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canWrite && (
            <Button
              variant="secondary"
              size="sm"
              loading={validatingEmail}
              loadingText="Checking..."
              onClick={handleValidateEmail}
            >
              <MailCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Re-check Email
            </Button>
          )}
          {canRunAudit && (
            <Button
              variant="primary"
              size="sm"
              loading={runningAudit}
              loadingText="Running..."
              onClick={handleRunAudit}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Run Fresh Audit
            </Button>
          )}
          {canWrite && (
            <Button
              variant="secondary"
              size="sm"
              loading={generatingDraft}
              loadingText="Drafting..."
              onClick={() => void handleGenerateDraft()}
            >
              <Mail className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
              Generate Email Draft
            </Button>
          )}
          <Link
            href="/email-studio"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E3E0F4] bg-white px-3.5 py-2 text-xs font-medium text-[#1B1B24] transition-colors hover:bg-[#F5F2FF] sm:min-h-[34px]"
          >
            Draft Review
          </Link>
          <Link
            href={`/analysis/${encodeURIComponent(lead.id)}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E3E0F4] bg-white px-3.5 py-2 text-xs font-medium text-[#1B1B24] transition-colors hover:bg-[#F5F2FF] sm:min-h-[34px]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
            View Audit Report
          </Link>
        </div>
      </div>

      {/* Top Grid: Contact + Manual Override */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 lg:col-span-7">
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
            Contact &amp; Online Presence
          </h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-[#464555]">Email Address</dt>
              <dd className="mt-1 space-y-1.5">
                {displayEmail ? (
                  canSeeUnmaskedEmail ? (
                    <a
                      href={`mailto:${displayEmail}`}
                      className="font-mono text-xs text-[#3525CD] hover:underline break-all"
                    >
                      {displayEmail}
                    </a>
                  ) : (
                    <span className="font-mono text-xs text-[#464555]">{displayEmail}</span>
                  )
                ) : (
                  <span className="text-xs text-[#464555]">Not found</span>
                )}
                <div>
                  <EmailStatusBadge
                    status={lead.emailStatus}
                    reasonCode={lead.emailReasonCode}
                    suggestion={canSeeUnmaskedEmail ? lead.emailSuggestion : null}
                  />
                </div>
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-[#464555]">Phone</dt>
              <dd className="mt-1">
                {lead.businessPhone ? (
                  <a
                    href={`tel:${lead.businessPhone.replace(/[^\d+]/g, '')}`}
                    className="inline-flex items-center gap-1.5 font-mono text-xs text-[#1B1B24] hover:text-[#3525CD] hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
                    {lead.businessPhone}
                  </a>
                ) : (
                  <span className="text-xs text-[#464555]">Not available</span>
                )}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-[#464555]">Website</dt>
              <dd className="mt-1">
                {lead.website ? (
                  <a
                    href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#3525CD] hover:underline break-all"
                  >
                    <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{lead.website}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="text-xs text-[#464555]">No website recorded</span>
                )}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-[#464555]">Address</dt>
              <dd className="mt-1 inline-flex items-start gap-1.5 text-xs text-[#1B1B24]">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#464555]" aria-hidden="true" />
                <span>{lead.address ?? 'No street address on file'}</span>
              </dd>
            </div>
          </dl>
        </section>

        {/* Manual Override Panel */}
        <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 lg:col-span-5">
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
            Manual Classification Override
          </h2>
          <p className="mt-1 text-xs text-[#464555]">
            {canWrite
              ? 'Override automated website classification or lead status after manual verification.'
              : 'Read-only view. Manager or Admin role is required to change classification.'}
          </p>

          <form onSubmit={handleSaveOverride} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="override-website-class" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Website Classification
              </label>
              <select
                id="override-website-class"
                value={websiteClass}
                disabled={!canWrite || saving}
                onChange={(e) => setWebsiteClass(e.target.value as WebsiteClass)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24] disabled:bg-[#F5F2FF] disabled:text-[#464555]"
              >
                {websiteClassSchema.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {WEBSITE_CLASS_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="override-lead-status" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Pipeline Status
              </label>
              <select
                id="override-lead-status"
                value={status}
                disabled={!canWrite || saving}
                onChange={(e) => setStatus(e.target.value as LeadStatus)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24] disabled:bg-[#F5F2FF] disabled:text-[#464555]"
              >
                {leadStatusSchema.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {canWrite && (
              <Button type="submit" variant="primary" size="sm" loading={saving} loadingText="Saving...">
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Changes
              </Button>
            )}
          </form>
        </section>
      </div>

      {/* 6 Website Quality Checks */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
              Website Quality Checks (6 Signals)
            </h2>
            <p className="text-xs text-[#464555]">
              Deterministic checks collected before AI audit generation.
            </p>
          </div>
          <span className="font-mono text-xs text-[#464555]">Source: {lead.sourceType ?? 'IMPORT'}</span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {QUALITY_CHECK_LABELS.map((check) => {
            const val = lead.websiteChecks?.[check.key] ?? null;
            return (
              <div
                key={check.key}
                className="flex items-start justify-between gap-3 rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1B1B24]">{check.label}</p>
                  <p className="mt-0.5 text-[11px] text-[#464555]">{check.detail}</p>
                </div>
                {val === true ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-medium text-[#14532D]">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Pass
                  </span>
                ) : val === false ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFDAD6] px-2 py-0.5 text-[11px] font-medium text-[#93000A]">
                    <XCircle className="h-3 w-3" aria-hidden="true" />
                    Fail
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EAE6F4] px-2 py-0.5 text-[11px] font-medium text-[#464555]">
                    <HelpCircle className="h-3 w-3" aria-hidden="true" />
                    Not checked
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Provenance & Email Check History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#E3E0F4] bg-white p-5">
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
            Field Provenance &amp; Confidence
          </h2>
          <p className="mt-1 text-xs text-[#464555]">
            Traceable source and confidence score for enriched business fields.
          </p>

          {provenanceEntries.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-[#E3E0F4] bg-[#F8F7FC] p-4 text-xs text-[#464555]">
              No field-level provenance records yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
                <thead>
                  <tr className="text-[#464555]">
                    <th scope="col" className="pb-2 pr-3 font-medium">Field</th>
                    <th scope="col" className="pb-2 pr-3 font-medium">Source</th>
                    <th scope="col" className="pb-2 pr-3 font-medium">Confidence</th>
                    <th scope="col" className="pb-2 font-medium">Recorded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E0F4]">
                  {provenanceEntries.map(([field, meta]) => (
                    <tr key={field}>
                      <td className="py-2.5 pr-3 font-mono font-medium text-[#1B1B24]">{field}</td>
                      <td className="py-2.5 pr-3 text-[#464555]">{meta.source}</td>
                      <td className="py-2.5 pr-3 font-mono text-[#1B1B24]">
                        {meta.confidence !== null ? `${Math.round(meta.confidence * 100)}%` : '—'}
                      </td>
                      <td className="py-2.5 text-[#464555]">
                        {meta.fetchedAt ? new Date(meta.fetchedAt).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#E3E0F4] bg-white p-5">
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
            Email Verification History
          </h2>
          <p className="mt-1 text-xs text-[#464555]">
            Syntax, MX, disposable-domain, and role-inbox verification checks.
          </p>

          {lead.emailHistory.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-[#E3E0F4] bg-[#F8F7FC] p-4 text-xs text-[#464555]">
              No email validation history recorded yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#E3E0F4]">
              {lead.emailHistory.map((item, idx) => (
                <li key={`${item.checkedAt}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="space-y-1">
                    <EmailStatusBadge
                      status={item.status}
                      reasonCode={item.reasonCode}
                      suggestion={canSeeUnmaskedEmail ? item.suggestion : null}
                    />
                    {item.reasonCode && (
                      <p className="font-mono text-[11px] text-[#464555]">
                        Reason: {item.reasonCode}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-[#464555]">
                    {new Date(item.checkedAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Latest AI Website Audit & Evidence */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
              Latest Website Audit &amp; Evidence
            </h2>
            <p className="text-xs text-[#464555]">
              Every claim is tied to an explicit evidence ID extracted from the inspected page.
            </p>
          </div>
          {latestAudit && (
            <Link
              href={`/analysis/${encodeURIComponent(lead.id)}`}
              className="text-xs font-medium text-[#3525CD] hover:underline"
            >
              Open Full Audit View
            </Link>
          )}
        </div>

        {!latestAudit ? (
          <p className="mt-4 rounded-lg border border-dashed border-[#E3E0F4] bg-[#F8F7FC] p-4 text-xs text-[#464555]">
            No AI audit has been run for this lead yet.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3">
                <p className="text-[11px] text-[#464555]">Performance</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#1B1B24]">
                  {latestAudit.performanceScore ?? '—'}
                </p>
              </div>
              <div className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3">
                <p className="text-[11px] text-[#464555]">SEO Score</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#1B1B24]">
                  {latestAudit.seoScore ?? '—'}
                </p>
              </div>
              <div className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3">
                <p className="text-[11px] text-[#464555]">Mobile Friendly</p>
                <p className="mt-1 text-sm font-semibold text-[#1B1B24]">
                  {latestAudit.mobileFriendly === null ? '—' : latestAudit.mobileFriendly ? 'Yes' : 'No'}
                </p>
              </div>
              <div className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3">
                <p className="text-[11px] text-[#464555]">HTTPS</p>
                <p className="mt-1 text-sm font-semibold text-[#1B1B24]">
                  {latestAudit.hasHttps === null ? '—' : latestAudit.hasHttps ? 'Enabled' : 'Missing'}
                </p>
              </div>
            </div>

            {latestAudit.cleanedContentSummary && (
              <p className="rounded-lg border border-[#E3E0F4] bg-[#F5F2FF] p-3 text-xs leading-relaxed text-[#1B1B24]">
                {latestAudit.cleanedContentSummary}
              </p>
            )}

            {latestAudit.findings.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#1B1B24]">Evidence-Backed Findings</h3>
                <ul className="space-y-2">
                  {latestAudit.findings.map((finding, idx) => (
                    <li
                      key={finding.id ?? finding.evidenceId ?? idx}
                      className="rounded-lg border border-[#E3E0F4] bg-white p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1B1B24]">{finding.claim}</span>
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
                            <span className="rounded bg-[#EAE6F4] px-2 py-0.5 font-mono text-[11px] text-[#464555]">
                              {finding.evidenceId}
                            </span>
                          )}
                        </div>
                      </div>
                      {finding.evidenceSnippet && (
                        <p className="mt-1.5 font-mono text-[11px] text-[#464555]">
                          Evidence: {finding.evidenceSnippet}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
