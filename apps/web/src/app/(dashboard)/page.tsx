'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  CloudOff,
  FileSpreadsheet,
  Megaphone,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Upload,
  Users,
} from 'lucide-react';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api').replace(
  /\/$/,
  ''
);

interface LeadRow {
  id: string;
  businessName?: string | null;
  emailStatus?: 'VALID' | 'INVALID' | 'RISKY' | 'UNKNOWN' | null;
  websiteUrl?: string | null;
}

interface AgentRunRow {
  id: string;
  prompt: string;
  status: string;
  createdAt?: string;
}

interface CampaignRow {
  id: string;
  name: string;
  status: string;
  sentCount?: number;
  hardBounceCount?: number;
}

export default function OverviewPage() {
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [templateCount, setTemplateCount] = useState(0);
  const [runs, setRuns] = useState<AgentRunRow[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [uiState, setUiState] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [toast, setToast] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const loadDashboard = async () => {
    setUiState('loading');
    try {
      const [leadsRes, tplRes, runsRes, campRes] = await Promise.all([
        fetch(`${API_BASE}/leads`, { credentials: 'include' }),
        fetch(`${API_BASE}/templates`, { credentials: 'include' }),
        fetch(`${API_BASE}/agent/runs`, { credentials: 'include' }),
        fetch(`${API_BASE}/campaigns`, { credentials: 'include' }).catch(() => null),
      ]);

      if (!leadsRes.ok) throw new Error('API unavailable');

      const leadsData = await leadsRes.json();
      const leadList: LeadRow[] = Array.isArray(leadsData)
        ? leadsData
        : (leadsData?.leads ?? leadsData?.data ?? []);

      const tplData = tplRes.ok ? await tplRes.json() : [];
      const tplList = Array.isArray(tplData) ? tplData : (tplData?.templates ?? tplData?.data ?? []);

      const runsData = runsRes.ok ? await runsRes.json() : [];
      const runList: AgentRunRow[] = Array.isArray(runsData)
        ? runsData
        : (runsData?.runs ?? runsData?.agentRuns ?? runsData?.data ?? []);

      const campData = campRes && campRes.ok ? await campRes.json() : [];
      const campList: CampaignRow[] = Array.isArray(campData)
        ? campData
        : (campData?.campaigns ?? campData?.data ?? []);

      setLeads(leadList);
      setTemplateCount(tplList.length);
      setRuns(runList);
      setCampaigns(campList);
      setUiState(leadList.length === 0 && runList.length === 0 ? 'empty' : 'ready');
    } catch {
      setUiState('error');
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const stats = useMemo(() => {
    const total = leads.length;
    const valid = leads.filter((l) => l.emailStatus === 'VALID').length;
    const risky = leads.filter((l) => l.emailStatus === 'RISKY').length;
    const noWebsite = leads.filter((l) => !l.websiteUrl).length;
    const pendingApprovals = runs.filter((r) => r.status === 'AWAITING_APPROVAL').length;
    const validPct = total > 0 ? `${((valid / total) * 100).toFixed(1)}%` : '0%';
    return { total, valid, risky, noWebsite, pendingApprovals, validPct };
  }, [leads, runs]);

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 p-4 sm:p-6">
      {/* Page Intro + Actions */}
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-headline text-[22px] leading-7 font-semibold tracking-tight text-[#1B1B24]">
            Pipeline Overview
          </h2>
          <p className="text-sm text-[#464555]">
            Monitor lead discovery volume, 4-state email verification health, and bounded AI
            outreach.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/templates"
            onClick={() => triggerToast('Opening Template Mapper & XLSX Export')}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#E3E0F4] bg-white px-4 py-2 text-sm font-medium text-[#1B1B24] transition-colors hover:bg-[#F5F2FF]"
          >
            <Upload className="h-4 w-4" />
            Import / Export
          </Link>

          <Link
            href="/agent"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3525CD] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#4F46E5]"
          >
            <Sparkles className="h-4 w-4" />
            Discover Leads
          </Link>
        </div>
      </section>

      {/* LOADING STATE */}
      {uiState === 'loading' && (
        <div className="flex flex-col gap-6" aria-busy="true">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="flex h-28 animate-pulse flex-col justify-between rounded-xl border border-[#E3E0F4] bg-white p-5"
              >
                <div className="h-3 w-24 rounded bg-[#EAE6F4]" />
                <div className="h-7 w-20 rounded bg-[#EAE6F4]" />
                <div className="h-3 w-32 rounded bg-[#EAE6F4]" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EMPTY STATE */}
      {uiState === 'empty' && (
        <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-[#E3E0F4] bg-white p-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F2EFFF] text-[#3525CD]">
            <Bot className="h-6 w-6" />
          </div>
          <div className="max-w-md space-y-1">
            <h3 className="font-headline text-lg font-semibold text-[#1B1B24]">
              No lead or campaign data yet
            </h3>
            <p className="text-sm text-[#464555]">
              Start by discovering B2B companies with the AI Lead Agent or uploading a CSV/XLSX
              template.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/agent"
              className="rounded-lg bg-[#3525CD] px-4 py-2 text-sm font-medium text-white hover:bg-[#4F46E5]"
            >
              Discover Leads
            </Link>
            <Link
              href="/templates"
              className="rounded-lg border border-[#E3E0F4] bg-white px-4 py-2 text-sm font-medium text-[#1B1B24] hover:bg-[#F5F2FF]"
            >
              Import CSV / XLSX
            </Link>
          </div>
        </div>
      )}

      {/* ERROR STATE */}
      {uiState === 'error' && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[#BA1A1A] bg-white p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFDAD6] text-[#93000A]">
              <CloudOff className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-headline text-base font-semibold text-[#1B1B24]">
                Unable to reach analytics API
              </h3>
              <p className="text-sm text-[#464555]">
                Confirm the NestJS API is running on port 3001 and you are signed in, then retry.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="shrink-0 rounded-lg bg-[#3525CD] px-4 py-2 text-sm font-medium text-white hover:bg-[#4F46E5]"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* READY STATE */}
      {uiState === 'ready' && (
        <>
          {/* 6 KPI Metric Cards (3x2 Grid) */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <article className="flex flex-col justify-between gap-2 rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
              <header className="flex items-center justify-between">
                <h3 className="text-xs font-medium text-[#464555]">Total Leads</h3>
                <Users className="h-[18px] w-[18px] text-[#3525CD]" />
              </header>
              <div className="flex items-center justify-between">
                <p className="font-headline text-[22px] font-semibold text-[#1B1B24] tabular-nums">
                  {stats.total.toLocaleString()}
                </p>
                <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-medium text-[#14532D]">
                  Active DB
                </span>
              </div>
              <p className="text-xs text-[#464555]">Scoped by PostgreSQL RLS</p>
            </article>

            <article className="flex flex-col justify-between gap-2 rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
              <header className="flex items-center justify-between">
                <h3 className="text-xs font-medium text-[#464555]">Verified Emails</h3>
                <ShieldCheck className="h-[18px] w-[18px] text-[#15803D]" />
              </header>
              <div className="flex items-center justify-between">
                <p className="font-headline text-[22px] font-semibold text-[#1B1B24] tabular-nums">
                  {stats.valid.toLocaleString()}
                </p>
                <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-medium text-[#14532D] tabular-nums">
                  {stats.validPct}
                </span>
              </div>
              <p className="text-xs text-[#464555]">Syntax &amp; DNS MX validated</p>
            </article>

            <article className="flex flex-col justify-between gap-2 rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
              <header className="flex items-center justify-between">
                <h3 className="text-xs font-medium text-[#464555]">No-Website Targets</h3>
                <Sparkles className="h-[18px] w-[18px] text-[#3525CD]" />
              </header>
              <div className="flex items-center justify-between">
                <p className="font-headline text-[22px] font-semibold text-[#1B1B24] tabular-nums">
                  {stats.noWebsite.toLocaleString()}
                </p>
                <span className="rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-[11px] font-medium text-[#1E3A8A]">
                  Web Outreach
                </span>
              </div>
              <p className="text-xs text-[#464555]">Businesses missing a website</p>
            </article>

            <article className="flex flex-col justify-between gap-2 rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
              <header className="flex items-center justify-between">
                <h3 className="text-xs font-medium text-[#464555]">Pending Agent Approvals</h3>
                <Bot className="h-[18px] w-[18px] text-[#3525CD]" />
              </header>
              <div className="flex items-center justify-between">
                <p className="font-headline text-[22px] font-semibold text-[#1B1B24] tabular-nums">
                  {stats.pendingApprovals}
                </p>
                <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-medium text-[#78350F]">
                  Human Gate
                </span>
              </div>
              <p className="text-xs text-[#464555]">{runs.length} total agent runs logged</p>
            </article>

            <article className="flex flex-col justify-between gap-2 rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
              <header className="flex items-center justify-between">
                <h3 className="text-xs font-medium text-[#464555]">Saved XLSX Templates</h3>
                <FileSpreadsheet className="h-[18px] w-[18px] text-[#58579B]" />
              </header>
              <div className="flex items-center justify-between">
                <p className="font-headline text-[22px] font-semibold text-[#1B1B24] tabular-nums">
                  {templateCount}
                </p>
                <span className="rounded-full bg-[#F2EFFF] px-2.5 py-0.5 text-[11px] font-medium text-[#3525CD]">
                  Formula-Safe
                </span>
              </div>
              <p className="text-xs text-[#464555]">Exact header order preserved</p>
            </article>

            <article className="flex flex-col justify-between gap-2 rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
              <header className="flex items-center justify-between">
                <h3 className="text-xs font-medium text-[#464555]">Risky / Review Emails</h3>
                <MessageSquare className="h-[18px] w-[18px] text-[#B45309]" />
              </header>
              <div className="flex items-center justify-between">
                <p className="font-headline text-[22px] font-semibold text-[#1B1B24] tabular-nums">
                  {stats.risky}
                </p>
                <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-medium text-[#78350F]">
                  Confirm First
                </span>
              </div>
              <p className="text-xs text-[#464555]">Role-based, disposable, or typo flagged</p>
            </article>
          </section>

          {/* Charts Row */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Lead Generation Activity SVG Bar Chart */}
            <article className="flex flex-col justify-between gap-4 rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs lg:col-span-7">
              <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-headline text-base font-semibold text-[#1B1B24]">
                    Lead Generation Activity
                  </h3>
                  <p className="text-xs text-[#464555]">
                    Discovered vs. verified contacts over the last 14 days
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-medium text-[#464555]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#3525CD]" />
                    Discovered
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#15803D]" />
                    Verified
                  </span>
                </div>
              </header>

              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 640 190"
                  className="h-48 w-full min-w-[460px]"
                  role="img"
                  aria-label="14-day lead discovery and verification bar chart"
                >
                  <line x1="36" y1="20" x2="620" y2="20" stroke="#E3E0F4" strokeDasharray="3 3" />
                  <line x1="36" y1="65" x2="620" y2="65" stroke="#E3E0F4" strokeDasharray="3 3" />
                  <line x1="36" y1="110" x2="620" y2="110" stroke="#E3E0F4" strokeDasharray="3 3" />
                  <line x1="36" y1="155" x2="620" y2="155" stroke="#E3E0F4" />
                  {[
                    [52, 88, 102],
                    [93, 74, 92],
                    [134, 62, 84],
                    [175, 95, 110],
                    [216, 54, 76],
                    [257, 68, 86],
                    [298, 42, 65],
                    [339, 58, 78],
                    [380, 49, 71],
                    [421, 34, 56],
                    [462, 46, 68],
                    [503, 38, 60],
                    [544, 28, 48],
                    [585, 24, 44],
                  ].map(([x, y1, y2], idx) => (
                    <g key={idx}>
                      <rect x={x} y={y1} width="12" height={155 - y1} rx="3" fill="#3525CD" />
                      <rect x={x + 14} y={y2} width="12" height={155 - y2} rx="3" fill="#15803D" />
                    </g>
                  ))}
                </svg>
              </div>
            </article>

            {/* Email Quality Funnel */}
            <article className="flex flex-col justify-between gap-4 rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs lg:col-span-5">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-headline text-base font-semibold text-[#1B1B24]">
                    Deliverability &amp; Quality Funnel
                  </h3>
                  <p className="text-xs text-[#464555]">Four-state email hygiene breakdown</p>
                </div>
                <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-medium text-[#14532D]">
                  Protected
                </span>
              </header>

              <div className="flex flex-col gap-4 text-xs">
                {[
                  { label: 'Total Collected Leads', value: stats.total, pct: 100, color: 'bg-[#3525CD]' },
                  {
                    label: 'Valid Emails (Campaign Ready)',
                    value: stats.valid,
                    pct: stats.total ? (stats.valid / stats.total) * 100 : 0,
                    color: 'bg-[#15803D]',
                  },
                  {
                    label: 'No-Website Opportunities',
                    value: stats.noWebsite,
                    pct: stats.total ? (stats.noWebsite / stats.total) * 100 : 0,
                    color: 'bg-[#4F46E5]',
                  },
                  {
                    label: 'Risky (Requires Confirmation)',
                    value: stats.risky,
                    pct: stats.total ? (stats.risky / stats.total) * 100 : 0,
                    color: 'bg-[#B45309]',
                  },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#1B1B24]">{bar.label}</span>
                      <span className="font-mono font-medium text-[#1B1B24] tabular-nums">
                        {bar.value} ({bar.pct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAE6F4]">
                      <div
                        className={`h-full rounded-full ${bar.color}`}
                        style={{ width: `${Math.max(bar.pct, 4)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between border-t border-[#E3E0F4] pt-3 text-xs">
                <span className="text-[#464555]">
                  Auto-pause threshold: <strong className="text-[#1B1B24]">&ge;5% (n&ge;50)</strong>
                </span>
                <Link href="/leads" className="font-medium text-[#3525CD] hover:underline">
                  Inspect leads &rarr;
                </Link>
              </div>
            </article>
          </section>

          {/* Bottom Row: Agent Runs / Campaigns Table + AI Insights */}
          <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Recent Agent Plans & Campaigns Table */}
            <div className="flex flex-col gap-3 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h3 className="font-headline text-base font-semibold text-[#1B1B24]">
                  Recent Agent Plans &amp; Campaigns
                </h3>
                <Link href="/agent" className="text-xs font-medium text-[#3525CD] hover:underline">
                  Manage in AI Agent
                </Link>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#E3E0F4] bg-white shadow-xs">
                <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                  <thead className="border-b border-[#E3E0F4] bg-[#F5F2FF] text-[#464555]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Workflow / Prompt</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E0F4]">
                    {runs.slice(0, 4).map((run) => (
                      <tr key={run.id} className="transition-colors hover:bg-[#F5F2FF]">
                        <td className="max-w-xs truncate px-4 py-3 font-medium text-[#1B1B24]">
                          {run.prompt}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              run.status === 'COMPLETED'
                                ? 'bg-[#DCFCE7] text-[#14532D]'
                                : run.status === 'AWAITING_APPROVAL'
                                  ? 'bg-[#FEF3C7] text-[#78350F]'
                                  : 'bg-[#EAE6F4] text-[#464555]'
                            }`}
                          >
                            {run.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <Link
                            href="/agent"
                            className="font-medium text-[#3525CD] hover:underline"
                          >
                            Review &rarr;
                          </Link>
                        </td>
                      </tr>
                    ))}
                    {campaigns.slice(0, 2).map((camp) => (
                      <tr key={camp.id} className="transition-colors hover:bg-[#F5F2FF]">
                        <td className="px-4 py-3 font-medium text-[#1B1B24]">
                          <span className="inline-flex items-center gap-1.5">
                            <Megaphone className="h-3.5 w-3.5 text-[#3525CD]" />
                            {camp.name}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-medium text-[#14532D]">
                            {camp.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <Link
                            href="/campaigns"
                            className="font-medium text-[#3525CD] hover:underline"
                          >
                            Open &rarr;
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* AI-Generated Insights Card */}
            <article className="flex flex-col gap-3 rounded-xl border border-[#E3E0F4] bg-[#F5F2FF] p-5 lg:col-span-5">
              <header className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#3525CD]" />
                  <h3 className="font-headline text-sm font-semibold text-[#1B1B24]">
                    AI-Generated Insights
                  </h3>
                </div>
                <span className="text-[11px] font-medium text-[#3525CD]">Live Workspace</span>
              </header>

              <ul className="flex flex-col gap-2.5 text-xs">
                <li className="flex items-start gap-2.5 rounded-lg border border-[#E3E0F4] bg-white p-3">
                  <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                  <p className="text-[#464555]">
                    <strong className="text-[#1B1B24]">{stats.noWebsite} leads</strong> have no
                    website—ideal targets for web-design outreach drafts.
                  </p>
                </li>
                <li className="flex items-start gap-2.5 rounded-lg border border-[#E3E0F4] bg-white p-3">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
                  <p className="text-[#464555]">
                    <strong className="text-[#1B1B24]">
                      {stats.pendingApprovals} agent plan{stats.pendingApprovals === 1 ? '' : 's'}
                    </strong>{' '}
                    awaiting human approval before BullMQ executes.
                  </p>
                </li>
                <li className="flex items-start gap-2.5 rounded-lg border border-[#E3E0F4] bg-white p-3">
                  <Send className="mt-0.5 h-4 w-4 shrink-0 text-[#3525CD]" />
                  <p className="text-[#464555]">
                    Direct email sending from prompts is permanently blocked—all outreach stays in
                    Drafts for review.
                  </p>
                </li>
              </ul>
            </article>
          </section>
        </>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-50 flex items-center gap-2.5 rounded-lg bg-[#302F39] px-4 py-3 text-xs font-medium text-[#F3EFFC] shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 text-[#C3C0FF]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
