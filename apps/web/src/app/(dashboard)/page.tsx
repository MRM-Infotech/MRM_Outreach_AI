'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Compass,
  Download,
  Mail,
  ShieldCheck,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { z } from 'zod';
import {
  draftItemSchema,
  exportJobsListSchema,
  importRunSchema,
  leadsListResponseSchema,
  searchRunSchema,
  usageSummarySchema,
  type DraftItem,
  type ExportJobRecord,
  type ImportRunRecord,
  type LeadRecord,
  type SearchRunRecord,
  type UsageSummary,
} from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { useAuth, useCan } from '@/lib/auth-context';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  StatusChip,
} from '@/components/ui/StatePanels';

const importsRespSchema = z.object({ imports: z.array(importRunSchema).default([]) });
const searchRespSchema = z.object({ runs: z.array(searchRunSchema).default([]) });
const draftsRespSchema = z.union([
  z.array(draftItemSchema),
  z.object({ drafts: z.array(draftItemSchema).default([]) }).transform((v) => v.drafts),
]);

export default function RoleBasedHomePage() {
  const { user, role, isAuthenticated, loading: authLoading } = useAuth();
  const canManageImports = useCan('imports:manage');
  const canExport = useCan('exports:manage');
  const canReviewDrafts = useCan('drafts:review');
  const canViewUsage = useCan('usage:read');
  const canManageUsers = useCan('admin:users');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [totalLeads, setTotalLeads] = useState(0);
  const [exportsList, setExportsList] = useState<ExportJobRecord[]>([]);
  const [importsList, setImportsList] = useState<ImportRunRecord[]>([]);
  const [searchesList, setSearchesList] = useState<SearchRunRecord[]>([]);
  const [draftsList, setDraftsList] = useState<DraftItem[]>([]);
  const [usage, setUsage] = useState<UsageSummary | null>(null);

  const loadHomeData = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);

    const [leadsRes, draftsRes, exportsRes, importsRes, searchesRes, usageRes] = await Promise.all([
      apiRequest('/leads?limit=100', { schema: leadsListResponseSchema }),
      apiRequest('/email-drafts', { schema: draftsRespSchema }),
      canExport
        ? apiRequest('/exports', { schema: exportJobsListSchema })
        : Promise.resolve(null),
      canManageImports
        ? apiRequest('/imports', { schema: importsRespSchema })
        : Promise.resolve(null),
      canManageImports
        ? apiRequest('/search/runs', { schema: searchRespSchema })
        : Promise.resolve(null),
      canViewUsage
        ? apiRequest('/usage/analytics', { schema: usageSummarySchema })
        : Promise.resolve(null),
    ]);

    if (!leadsRes.ok && leadsRes.status !== 404) {
      setErrorMsg(leadsRes.error ?? 'Could not load workspace overview.');
      setRequestId(leadsRes.requestId);
      setLoading(false);
      return;
    }

    if (leadsRes.ok && leadsRes.data) {
      setLeads(leadsRes.data.data);
      setTotalLeads(leadsRes.data.meta.total);
    }
    if (draftsRes.ok && draftsRes.data) setDraftsList(draftsRes.data);
    if (exportsRes?.ok && exportsRes.data) setExportsList(exportsRes.data);
    if (importsRes?.ok && importsRes.data) setImportsList(importsRes.data.imports);
    if (searchesRes?.ok && searchesRes.data) setSearchesList(searchesRes.data.runs);
    if (usageRes?.ok && usageRes.data) setUsage(usageRes.data);

    setLoading(false);
  }, [isAuthenticated, canExport, canManageImports, canViewUsage]);

  useEffect(() => {
    if (authLoading) return;
    const timer = setTimeout(() => {
      void loadHomeData();
    }, 0);
    return () => clearTimeout(timer);
  }, [authLoading, loadHomeData]);

  const metrics = useMemo(() => {
    const valid = leads.filter((l) => l.emailStatus === 'VALID').length;
    const risky = leads.filter((l) => l.emailStatus === 'RISKY').length;
    const invalid = leads.filter((l) => l.emailStatus === 'INVALID').length;
    const unknown = leads.filter((l) => l.emailStatus === 'UNKNOWN').length;
    const noWebsite = leads.filter(
      (l) => l.websiteClass === 'NO_WEBSITE' || l.websiteClass === 'SOCIAL_ONLY',
    ).length;
    const pendingDrafts = draftsList.filter((d) => d.status === 'DRAFT').length;
    return { valid, risky, invalid, unknown, noWebsite, pendingDrafts };
  }, [leads, draftsList]);

  if (authLoading || loading) {
    return (
      <div className="mx-auto w-full max-w-[1440px] p-4 sm:p-6">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto w-full max-w-3xl p-4 sm:p-8">
        <EmptyState
          title="Sign in to open your workspace"
          description="MRM Outreach AI uses role-based workspace access (Admin, Manager, Viewer) backed by HttpOnly session cookies."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#3525CD] px-4 py-2 text-sm font-medium text-white hover:bg-[#2B1EB0]"
              >
                Sign in
              </Link>
              <Link
                href="/welcome"
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#E3E0F4] bg-white px-4 py-2 text-sm font-medium text-[#1B1B24] hover:bg-[#F5F2FF]"
              >
                View public site
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 p-4 sm:p-6">
      {/* Role-Based Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-headline text-xl font-semibold tracking-tight text-[#1B1B24] sm:text-2xl">
              Welcome back, {user?.name ?? 'Team Member'}
            </h1>
            <StatusChip
              tone={role === 'ADMIN' ? 'info' : role === 'MANAGER' ? 'success' : 'neutral'}
              label={`${role} role`}
            />
          </div>
          <p className="mt-1 text-sm text-[#464555]">
            {role === 'ADMIN'
              ? 'Full workspace visibility: pipeline health, sending reputation, LLM spend against cap, and team management.'
              : role === 'MANAGER'
                ? 'Pipeline counts, recent imports and area searches, email verification health, exports, and draft review queue.'
                : 'Read-only workspace metrics. Contact addresses are masked and export actions are restricted.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageImports && (
            <Link
              href="/search"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#3525CD] px-4 py-2 text-xs font-medium text-white hover:bg-[#2B1EB0] sm:min-h-[38px]"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              New area search
            </Link>
          )}
          {canManageImports && (
            <Link
              href="/imports"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E3E0F4] bg-white px-4 py-2 text-xs font-medium text-[#1B1B24] hover:bg-[#F5F2FF] sm:min-h-[38px]"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Import leads
            </Link>
          )}
        </div>
      </section>

      {errorMsg && (
        <ErrorState
          message={errorMsg}
          requestId={requestId}
          onRetry={() => void loadHomeData()}
        />
      )}

      {/* Core Pipeline KPI Grid (Visible to all roles) */}
      <section aria-label="Pipeline metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#464555]">Total leads</p>
          <p className="font-headline mt-2 text-2xl font-semibold text-[#1B1B24] tabular-nums">
            {totalLeads.toLocaleString()}
          </p>
          <Link href="/leads" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#3525CD] hover:underline">
            Open directory <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </article>

        <article className="rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#464555]">Valid emails</p>
          <p className="font-headline mt-2 text-2xl font-semibold text-[#14532D] tabular-nums">
            {metrics.valid}
          </p>
          <p className="mt-2 text-xs text-[#464555]">
            Risky: {metrics.risky} · Invalid: {metrics.invalid} · Unknown: {metrics.unknown}
          </p>
        </article>

        <article className="rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#464555]">No-website &amp; social-only</p>
          <p className="font-headline mt-2 text-2xl font-semibold text-[#3525CD] tabular-nums">
            {metrics.noWebsite}
          </p>
          <p className="mt-2 text-xs text-[#464555]">High-priority web redesign targets</p>
        </article>

        <article className="rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#464555]">Draft review queue</p>
          <p className="font-headline mt-2 text-2xl font-semibold text-[#78350F] tabular-nums">
            {metrics.pendingDrafts}
          </p>
          <Link href="/email-studio" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#3525CD] hover:underline">
            {canReviewDrafts ? 'Review drafts' : 'View drafts'}{' '}
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </article>
      </section>

      {/* Admin-Only Governance Widgets */}
      {canViewUsage && usage && (
        <section aria-label="Admin workspace governance" className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <article className="rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#464555]">Sending health</p>
              <ShieldCheck className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
            </div>
            <p className="font-headline mt-2 text-xl font-semibold text-[#1B1B24] tabular-nums">
              {usage.emailsSentToday} / {usage.dailySendCap} today
            </p>
            <p className="mt-1 text-xs text-[#464555]">
              Bounce rate: {usage.bounceRatePct}% · Complaints: {usage.complaintRatePct}%
            </p>
          </article>

          <article className="rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#464555]">LLM spend against cap</p>
              <Wallet className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
            </div>
            <p className="font-headline mt-2 text-xl font-semibold text-[#1B1B24] tabular-nums">
              ${usage.llmCostUsd.toFixed(2)} / ${usage.llmMonthlyCapUsd.toFixed(2)}
            </p>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#EAE6F4]">
              <div
                className="h-full rounded-full bg-[#3525CD]"
                style={{
                  width: `${Math.min(100, (usage.llmCostUsd / Math.max(1, usage.llmMonthlyCapUsd)) * 100)}%`,
                }}
              />
            </div>
          </article>

          {canManageUsers && (
            <article className="rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#464555]">Workspace users</p>
                <Users className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
              </div>
              <p className="font-headline mt-2 text-xl font-semibold text-[#1B1B24] tabular-nums">
                {usage.activeUsersCount} active
              </p>
              <Link href="/settings/users" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#3525CD] hover:underline">
                Manage roles &amp; invites <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </article>
          )}
        </section>
      )}

      {/* Manager & Admin Operational Cards */}
      {(canManageImports || canExport) && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {canManageImports && (
            <article className="rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#E3E0F4] pb-3">
                <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
                  Recent imports &amp; area searches
                </h2>
                <Link href="/imports" className="text-xs font-medium text-[#3525CD] hover:underline">
                  View all
                </Link>
              </div>
              <div className="mt-3 space-y-2.5 text-xs">
                {importsList.slice(0, 2).map((imp) => (
                  <div
                    key={imp.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3 py-2.5"
                  >
                    <div>
                      <p className="font-medium text-[#1B1B24]">{imp.fileName}</p>
                      <p className="text-[#464555]">
                        {imp.validRows} valid · {imp.duplicateRows} duplicates · {imp.rejectedRows}{' '}
                        rejected
                      </p>
                    </div>
                    <StatusChip tone="success" label={imp.status} />
                  </div>
                ))}
                {searchesList.slice(0, 2).map((run) => (
                  <div
                    key={run.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3 py-2.5"
                  >
                    <div>
                      <p className="font-medium text-[#1B1B24]">
                        {run.category} in {run.area}
                      </p>
                      <p className="text-[#464555]">
                        {run.foundCount} found · {run.createdCount} added · Grid{' '}
                        {run.gridCellsCompleted}/{run.gridCellsTotal}
                      </p>
                    </div>
                    <StatusChip tone="info" label={run.status} />
                  </div>
                ))}
                {importsList.length === 0 && searchesList.length === 0 && (
                  <p className="py-4 text-center text-[#464555]">
                    No imports or area searches recorded yet.
                  </p>
                )}
              </div>
            </article>
          )}

          {canExport && (
            <article className="rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#E3E0F4] pb-3">
                <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
                  Recent Excel exports
                </h2>
                <Link href="/exports" className="text-xs font-medium text-[#3525CD] hover:underline">
                  Export builder
                </Link>
              </div>
              <div className="mt-3 space-y-2.5 text-xs">
                {exportsList.slice(0, 4).map((exp) => (
                  <div
                    key={exp.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#1B1B24]">
                        {exp.templateName ?? 'Custom Excel export'}
                      </p>
                      <p className="text-[#464555]">{exp.rowCount} rows</p>
                    </div>
                    <StatusChip
                      tone={
                        exp.status === 'COMPLETED'
                          ? 'success'
                          : exp.status === 'FAILED'
                            ? 'danger'
                            : 'info'
                      }
                      label={exp.status}
                    />
                  </div>
                ))}
                {exportsList.length === 0 && (
                  <p className="py-4 text-center text-[#464555]">
                    No Excel exports generated yet.
                  </p>
                )}
              </div>
            </article>
          )}
        </section>
      )}

      {/* Viewer Read-Only Notice */}
      {role === 'VIEWER' && (
        <section className="flex items-start gap-3 rounded-xl border border-[#E3E0F4] bg-[#F5F2FF] p-4 text-xs text-[#1B1B24]">
          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#3525CD]" aria-hidden="true" />
          <div>
            <p className="font-semibold">Viewer access active</p>
            <p className="mt-0.5 text-[#464555]">
              You can inspect leads (with email addresses masked), audits, and campaign delivery
              metrics. Ask a workspace Admin to upgrade your role for imports, exports, or sending.
            </p>
          </div>
        </section>
      )}

      {/* Quick Action Link for Exports */}
      {canExport && (
        <div className="flex justify-end">
          <Link
            href="/exports"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E3E0F4] bg-white px-4 py-2 text-xs font-medium text-[#1B1B24] hover:bg-[#F5F2FF] sm:min-h-[36px]"
          >
            <Download className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
            Open export builder
          </Link>
        </div>
      )}
    </div>
  );
}
