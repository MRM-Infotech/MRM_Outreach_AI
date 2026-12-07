'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  FileSpreadsheet,
  MailCheck,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { GlassCard, MetricTile } from '@/components/ui/GlassCard';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api').replace(
  /\/$/,
  '',
);
const ROOT_BASE = API_BASE.replace(/\/api$/, '');

interface LeadRow {
  id: string;
  businessName?: string | null;
  city?: string | null;
  email?: string | null;
  businessEmail?: string | null;
  emailStatus?: 'VALID' | 'INVALID' | 'RISKY' | 'UNKNOWN' | null;
  website?: string | null;
  websiteUrl?: string | null;
}

interface AgentRunSummary {
  id: string;
  prompt: string;
  status: string;
}

interface ReadinessPayload {
  status?: string;
  checks?: {
    database?: string;
    redis?: string;
    worker?: string;
  };
}

export default function DashboardOverviewPage() {
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [totalLeadsCount, setTotalLeadsCount] = useState<number>(0);
  const [templateCount, setTemplateCount] = useState(0);
  const [runs, setRuns] = useState<AgentRunSummary[]>([]);
  const [readiness, setReadiness] = useState<ReadinessPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [leadsRes, tplRes, runsRes, readyRes] = await Promise.allSettled([
          fetch(`${API_BASE}/leads?limit=100`, { credentials: 'include' }).catch(() => null),
          fetch(`${API_BASE}/templates`, { credentials: 'include' }).catch(() => null),
          fetch(`${API_BASE}/agent/runs`, { credentials: 'include' }).catch(() => null),
          fetch(`${ROOT_BASE}/readyz`).catch(() => null),
        ]);

        if (cancelled) return;

        if (leadsRes.status === 'fulfilled' && leadsRes.value?.ok) {
          const data = await leadsRes.value.json();
          const list: LeadRow[] = Array.isArray(data)
            ? data
            : (data?.leads ?? data?.data ?? []);
          setLeads(list);
          setTotalLeadsCount(
            typeof data?.meta?.total === 'number' ? data.meta.total : list.length,
          );
        }

        if (tplRes.status === 'fulfilled' && tplRes.value?.ok) {
          const data = await tplRes.value.json();
          const list = Array.isArray(data) ? data : (data?.templates ?? data?.data ?? []);
          setTemplateCount(list.length);
        }

        if (runsRes.status === 'fulfilled' && runsRes.value?.ok) {
          const data = await runsRes.value.json();
          const list = Array.isArray(data)
            ? data
            : (data?.runs ?? data?.agentRuns ?? data?.data ?? []);
          setRuns(list);
        }

        if (readyRes.status === 'fulfilled' && readyRes.value) {
          const data = await readyRes.value.json().catch(() => null);
          setReadiness(data);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const validEmails = leads.filter((l) => l.emailStatus === 'VALID').length;
  const noWebsiteCount = leads.filter((l) => !l.websiteUrl && !l.website).length;
  const pendingApprovals = runs.filter((r) => r.status === 'AWAITING_APPROVAL').length;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {/* Hero Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="font-mono text-xs tracking-widest text-[#C6F432] uppercase">
            Command Center
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Lead Intelligence &amp; Safe Outreach
          </h1>
          <p className="max-w-2xl text-sm text-zinc-400">
            Collect traceable local business leads, validate emails across four states, export
            formula-safe XLSX sheets, and approve bounded AI plans before execution.
          </p>
        </div>

        <Link
          href="/agent"
          className="btn-lime inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm"
        >
          <Bot className="h-4 w-4" />
          New Agent Plan
        </Link>
      </div>

      {/* KPI Bento Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Total Leads"
          value={loading ? '—' : totalLeadsCount}
          hint={`${noWebsiteCount} missing a website`}
          icon={<Users className="h-5 w-5" />}
        />
        <MetricTile
          label="Valid Emails"
          value={loading ? '—' : validEmails}
          hint="Eligible for human-reviewed drafts"
          icon={<MailCheck className="h-5 w-5" />}
          accent
        />
        <MetricTile
          label="Saved Templates"
          value={loading ? '—' : templateCount}
          hint="Exact header order + formula safety"
          icon={<FileSpreadsheet className="h-5 w-5" />}
        />
        <MetricTile
          label="Pending Approvals"
          value={loading ? '—' : pendingApprovals}
          hint={`${runs.length} total agent runs`}
          icon={<ShieldAlert className="h-5 w-5" />}
        />
      </div>

      {/* Lower Split: Pending Agent Plans & Live Service Health */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Agent Runs */}
        <GlassCard padding="lg" className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent AI Agent Plans</h2>
            <Link
              href="/agent"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#C6F432] hover:underline"
            >
              Open Agent
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {runs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-zinc-400">
              No agent plans yet. Start a plain-language search from the AI Lead Agent.
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {runs.slice(0, 4).map((run) => (
                <Link
                  key={run.id}
                  href="/agent"
                  className="flex items-center justify-between gap-4 py-3 transition hover:opacity-90"
                >
                  <p className="truncate text-sm text-zinc-200">{run.prompt}</p>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                      run.status === 'AWAITING_APPROVAL'
                        ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                        : run.status === 'COMPLETED'
                          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                          : 'bg-white/10 text-zinc-300'
                    }`}
                  >
                    {run.status.replace(/_/g, ' ')}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </GlassCard>

        {/* System Readiness & Quick Links */}
        <GlassCard padding="lg" className="space-y-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#C6F432]" />
              <h2 className="text-sm font-semibold text-white">System Readiness</h2>
            </div>
            <span className="font-mono text-xs text-zinc-400">/readyz</span>
          </div>

          <div className="space-y-2.5 text-sm">
            {[
              { name: 'Neon PostgreSQL (RLS)', state: readiness?.checks?.database },
              { name: 'BullMQ Redis Queue', state: readiness?.checks?.redis },
              { name: 'Python FastAPI Worker', state: readiness?.checks?.worker },
            ].map((svc) => {
              const ok = svc.state === 'ok';
              return (
                <div
                  key={svc.name}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
                >
                  <span className="text-zinc-200">{svc.name}</span>
                  <span
                    className={`inline-flex items-center gap-1.5 font-mono text-xs ${
                      ok ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {svc.state ?? 'offline'}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <Link
              href="/leads"
              className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-center text-xs font-medium text-white transition hover:border-[#C6F432]/40 hover:bg-white/[0.07]"
            >
              Inspect Leads
            </Link>
            <Link
              href="/templates"
              className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-center text-xs font-medium text-white transition hover:border-[#C6F432]/40 hover:bg-white/[0.07]"
            >
              Map XLSX Template
            </Link>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
