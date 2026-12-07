'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Mail,
  PauseCircle,
  PenTool,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api').replace(
  /\/$/,
  '',
);

interface DraftRecord {
  id: string;
  subject: string;
  bodyText?: string;
  body?: string;
  status: 'DRAFT' | 'APPROVED' | 'ARCHIVED' | string;
  llmProvider?: string | null;
  llmModel?: string | null;
  lead?: {
    businessName?: string | null;
    email?: string | null;
    businessEmail?: string | null;
    emailStatus?: string | null;
  } | null;
}

interface CampaignRecord {
  id: string;
  name: string;
  status: 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | string;
  sentCount?: number;
  hardBounceCount?: number;
  complaintCount?: number;
  dailyCap?: number;
}

export default function CampaignsWorkspace() {
  const [tab, setTab] = useState<'drafts' | 'campaigns'>('drafts');
  const [drafts, setDrafts] = useState<DraftRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [draftsRes, campaignsRes] = await Promise.allSettled([
        fetch(`${API_BASE}/drafts`, { credentials: 'include' }),
        fetch(`${API_BASE}/campaigns`, { credentials: 'include' }),
      ]);

      if (draftsRes.status === 'fulfilled' && draftsRes.value.ok) {
        const data = await draftsRes.value.json();
        setDrafts(Array.isArray(data) ? data : (data?.drafts ?? data?.data ?? []));
      }

      if (campaignsRes.status === 'fulfilled' && campaignsRes.value.ok) {
        const data = await campaignsRes.value.json();
        setCampaigns(Array.isArray(data) ? data : (data?.campaigns ?? data?.data ?? []));
      }
    } catch {
      setError('Could not load drafts and campaigns.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApproveDraft = async (draftId: string) => {
    setBusyId(draftId);
    setFeedback(null);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/drafts/${draftId}/approve`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload.error ?? payload.message ?? 'Could not approve draft.');
      }
      setDrafts((prev) =>
        prev.map((d) => (d.id === draftId ? { ...d, status: 'APPROVED' } : d)),
      );
      setFeedback('Draft approved for campaign scheduling. No email was sent automatically.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Approval failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleCampaign = async (campaign: CampaignRecord) => {
    setBusyId(campaign.id);
    setFeedback(null);
    setError(null);
    const action = campaign.status === 'ACTIVE' ? 'pause' : 'start';
    try {
      const res = await fetch(`${API_BASE}/campaigns/${campaign.id}/${action}`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload.error ?? payload.message ?? `Could not ${action} campaign.`);
      }
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === campaign.id
            ? { ...c, status: action === 'pause' ? 'PAUSED' : 'ACTIVE' }
            : c,
        ),
      );
      setFeedback(`Campaign "${campaign.name}" updated.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Campaign update failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="font-mono text-xs tracking-widest text-[#C6F432] uppercase">
            Outreach Review Gate
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Human-Reviewed Drafts &amp; Campaigns
          </h1>
          <p className="max-w-2xl text-sm text-zinc-400">
            Every AI-generated email starts in Drafts for human approval. Campaigns enforce
            Amazon SES daily caps, idempotency keys, and bounce auto-pause protection (minimum 50
            sent sample).
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.04] p-1">
          <button
            type="button"
            onClick={() => setTab('drafts')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
              tab === 'drafts' ? 'bg-[#C6F432] text-[#0B0B0C]' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            Drafts ({drafts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('campaigns')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
              tab === 'campaigns'
                ? 'bg-[#C6F432] text-[#0B0B0C]'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            Campaigns ({campaigns.length})
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{feedback}</span>
        </div>
      )}

      {loading ? (
        <GlassCard padding="lg" className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-[#C6F432]" />
          <span>Loading outreach workspace...</span>
        </GlassCard>
      ) : tab === 'drafts' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {drafts.length === 0 ? (
            <GlassCard padding="lg" className="lg:col-span-2 text-center text-sm text-zinc-400">
              No outreach drafts queued for review yet. Run the AI Lead Agent with a draft step to
              prepare personalized emails.
            </GlassCard>
          ) : (
            drafts.map((draft) => {
              const approved = draft.status === 'APPROVED';
              const recipientEmail = draft.lead?.email ?? draft.lead?.businessEmail ?? 'Verified email';
              const body = draft.bodyText ?? draft.body ?? '';
              return (
                <GlassCard key={draft.id} interactive padding="lg" className="flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-zinc-400">
                          {draft.lead?.businessName || 'Lead Recipient'} ·{' '}
                          <span className="font-mono">{recipientEmail}</span>
                        </p>
                        <h2 className="mt-1 text-base font-semibold text-white">{draft.subject}</h2>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                          approved
                            ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                        }`}
                      >
                        {draft.status}
                      </span>
                    </div>

                    <p className="whitespace-pre-wrap rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-xs leading-relaxed text-zinc-300">
                      {body}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/10 pt-3">
                    <span className="font-mono text-[11px] text-zinc-500">
                      {draft.llmProvider || 'gemini'} / {draft.llmModel || 'gemini-2.5-flash'}
                    </span>

                    {!approved ? (
                      <button
                        type="button"
                        disabled={busyId === draft.id}
                        onClick={() => handleApproveDraft(draft.id)}
                        className="btn-lime inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs disabled:opacity-50"
                      >
                        {busyId === draft.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        )}
                        Approve Draft
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Ready for Campaign
                      </span>
                    )}
                  </div>
                </GlassCard>
              );
            })
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {campaigns.length === 0 ? (
            <GlassCard padding="lg" className="text-center text-sm text-zinc-400">
              No campaigns created yet. Approve drafts first, then launch a throttled Amazon SES
              campaign.
            </GlassCard>
          ) : (
            campaigns.map((camp) => {
              const sent = camp.sentCount ?? 0;
              const bounces = camp.hardBounceCount ?? 0;
              const bounceRate = sent > 0 ? ((bounces / sent) * 100).toFixed(1) : '0.0';
              const isActive = camp.status === 'ACTIVE';

              return (
                <GlassCard key={camp.id} padding="md" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base font-semibold text-white">{camp.name}</h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                          isActive
                            ? 'bg-[#C6F432]/15 text-[#C6F432] ring-1 ring-[#C6F432]/30'
                            : 'bg-white/10 text-zinc-300'
                        }`}
                      >
                        {camp.status}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      Sent: <span className="font-mono text-white">{sent}</span> · Hard Bounces:{' '}
                      <span className="font-mono text-white">
                        {bounces} ({bounceRate}%)
                      </span>{' '}
                      · Complaints:{' '}
                      <span className="font-mono text-white">{camp.complaintCount ?? 0}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] text-zinc-300">
                      <ShieldAlert className="h-3.5 w-3.5 text-[#C6F432]" />
                      Auto-pause &ge;5% (n&ge;50)
                    </span>
                    <button
                      type="button"
                      disabled={busyId === camp.id}
                      onClick={() => handleToggleCampaign(camp)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                        isActive
                          ? 'border border-white/15 bg-white/5 text-white hover:bg-white/10'
                          : 'btn-lime'
                      }`}
                    >
                      {busyId === camp.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isActive ? (
                        <PauseCircle className="h-4 w-4" />
                      ) : (
                        <PlayCircle className="h-4 w-4" />
                      )}
                      {isActive ? 'Pause' : 'Start'}
                    </button>
                  </div>
                </GlassCard>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
