'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Megaphone,
  Pause,
  Play,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { campaignsListSchema, type CampaignRecord } from '@/contracts';
import { toggleCampaignAction } from '@/actions/campaigns.actions';
import { campaignsService } from '@/services/campaigns.service';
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

function formatRate(num: number, denom: number): string {
  if (!denom || denom <= 0) return '0.0%';
  return `${((num / denom) * 100).toFixed(1)}%`;
}

export default function CampaignsWorkspace() {
  const canManage = useCan('campaigns:manage');
  const toast = useToast();

  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [pauseGapMissing, setPauseGapMissing] = useState(false);

  const [confirmTarget, setConfirmTarget] = useState<{
    campaign: CampaignRecord;
    action: 'send' | 'pause';
  } | null>(null);
  const [mutating, setMutating] = useState(false);

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await campaignsService.list();
    if (res.ok && res.data !== undefined) {
      const parsed = campaignsListSchema.safeParse(res.data);
      if (parsed.success) {
        setCampaigns(parsed.data);
      } else {
        setError('Unexpected campaigns response format.');
        setRequestId(res.requestId);
      }
    } else {
      setError(res.error);
      setRequestId(res.requestId);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadCampaigns();
  }, [loadCampaigns]);

  const handleConfirmAction = async () => {
    if (!confirmTarget || !canManage || mutating) return;
    setMutating(true);
    setPauseGapMissing(false);
    const { campaign, action } = confirmTarget;
    const res = await toggleCampaignAction(
      campaign.id,
      action === 'pause' ? 'pause' : 'start',
    );
    setMutating(false);
    setConfirmTarget(null);

    if (res.ok) {
      toast.success(
        action === 'pause'
          ? `Paused campaign "${campaign.name}".`
          : `Started campaign "${campaign.name}".`,
      );
      await loadCampaigns();
    } else {
      toast.error(res.error ?? `Could not ${action} campaign.`);
    }
  };

  const totals = useMemo(() => {
    const running = campaigns.filter((c) => c.status === 'RUNNING' || c.status === 'ACTIVE').length;
    const autoPaused = campaigns.filter((c) => Boolean(c.autoPauseReason)).length;
    const sent = campaigns.reduce((sum, c) => sum + c.sentCount, 0);
    const delivered = campaigns.reduce((sum, c) => sum + c.deliveredCount, 0);
    return { total: campaigns.length, running, autoPaused, sent, delivered };
  }, [campaigns]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            Outreach Campaigns
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Schedule approved outreach sequences with daily send caps, deliverability monitoring, and automatic bounce/complaint pauses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={loadCampaigns}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
          {canManage && (
            <Link
              href="/campaigns/new"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#3525CD] px-4 py-2 text-xs font-medium text-white hover:bg-[#2B1EB0] sm:min-h-[34px]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Campaign
            </Link>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs font-medium text-[#464555]">Total Campaigns</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#1B1B24]">{totals.total}</p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs font-medium text-[#464555]">Running Now</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#14532D]">{totals.running}</p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs font-medium text-[#464555]">Auto-Paused Alerts</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#93000A]">{totals.autoPaused}</p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs font-medium text-[#464555]">Total Delivered</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#3525CD]">
            {totals.delivered}
            <span className="ml-1.5 text-xs font-normal text-[#464555]">/ {totals.sent} sent</span>
          </p>
        </div>
      </div>

      {pauseGapMissing && (
        <NotAvailableState
          feature="Campaign pause/resume controls"
          endpoint="POST /api/campaigns/:id/pause & /send"
          gapId="GAP-F6-01"
        />
      )}

      {/* List */}
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} requestId={requestId} onRetry={loadCampaigns} />
      ) : campaigns.length === 0 ? (
        <EmptyState
          title="No outreach campaigns yet"
          description="Create a campaign after reviewing and approving AI-written email drafts."
          action={
            canManage ? (
              <Link
                href="/campaigns/new"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#3525CD] px-4 py-2 text-xs font-medium text-white hover:bg-[#2B1EB0]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create First Campaign
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {campaigns.map((camp) => {
            const isRunning = camp.status === 'RUNNING' || camp.status === 'ACTIVE';
            return (
              <article
                key={camp.id}
                className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Megaphone className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
                      <Link
                        href={`/campaigns/${encodeURIComponent(camp.id)}`}
                        className="font-headline text-base font-semibold text-[#1B1B24] hover:text-[#3525CD] hover:underline"
                      >
                        {camp.name}
                      </Link>
                      <StatusChip
                        tone={
                          isRunning
                            ? 'success'
                            : camp.status === 'PAUSED'
                              ? 'warning'
                              : camp.status === 'FAILED'
                                ? 'danger'
                                : 'info'
                        }
                        label={camp.status}
                      />
                    </div>
                    {camp.description && (
                      <p className="text-xs text-[#464555]">{camp.description}</p>
                    )}
                    <p className="text-xs text-[#464555]">
                      Sender: <span className="font-mono text-[#1B1B24]">{camp.senderIdentity ?? 'Default SES Identity'}</span> •
                      Daily Cap: <strong className="font-mono text-[#1B1B24]">{camp.dailyLimit}/day</strong> •
                      Window: <span className="font-mono">{camp.sendWindow} ({camp.timezone})</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/campaigns/${encodeURIComponent(camp.id)}`}
                      className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E3E0F4] bg-white px-3.5 py-2 text-xs font-medium text-[#1B1B24] hover:bg-[#F5F2FF] sm:min-h-[34px]"
                    >
                      View Details
                    </Link>
                    {canManage && (
                      <Button
                        variant={isRunning ? 'secondary' : 'primary'}
                        size="sm"
                        onClick={() =>
                          setConfirmTarget({
                            campaign: camp,
                            action: isRunning ? 'pause' : 'send',
                          })
                        }
                      >
                        {isRunning ? (
                          <>
                            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            {camp.status === 'PAUSED' ? 'Resume' : 'Start'}
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>

                {camp.autoPauseReason && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-[#BA1A1A]/30 bg-[#FFDAD6] px-3.5 py-2.5 text-xs text-[#93000A]"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <span className="font-semibold">Auto-paused for deliverability safety: </span>
                      <span>{camp.autoPauseReason}</span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 border-t border-[#E3E0F4] pt-3 text-xs sm:grid-cols-5">
                  <div>
                    <span className="text-[#464555]">Sent</span>
                    <p className="font-mono text-sm font-semibold text-[#1B1B24]">{camp.sentCount}</p>
                  </div>
                  <div>
                    <span className="text-[#464555]">Delivered</span>
                    <p className="font-mono text-sm font-semibold text-[#14532D]">
                      {camp.deliveredCount} ({formatRate(camp.deliveredCount, camp.sentCount)})
                    </p>
                  </div>
                  <div>
                    <span className="text-[#464555]">Hard Bounces</span>
                    <p className="font-mono text-sm font-semibold text-[#93000A]">
                      {camp.hardBounceCount} ({formatRate(camp.hardBounceCount, camp.sentCount)})
                    </p>
                  </div>
                  <div>
                    <span className="text-[#464555]">Complaints</span>
                    <p className="font-mono text-sm font-semibold text-[#93000A]">
                      {camp.complaintCount} ({formatRate(camp.complaintCount, camp.sentCount)})
                    </p>
                  </div>
                  <div>
                    <span className="text-[#464555]">Unsubscribes</span>
                    <p className="font-mono text-sm font-semibold text-[#464555]">
                      {camp.unsubscribeCount} ({formatRate(camp.unsubscribeCount, camp.sentCount)})
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.action === 'pause'
            ? `Pause "${confirmTarget.campaign.name}"?`
            : `Start sending "${confirmTarget?.campaign.name}"?`
        }
        description={
          confirmTarget?.action === 'pause'
            ? 'Queued messages will stop dispatching immediately until you manually resume the campaign.'
            : 'Approved drafts matching this campaign will begin sending within the configured daily cap and schedule window.'
        }
        confirmLabel={confirmTarget?.action === 'pause' ? 'Pause Campaign' : 'Confirm Start Sending'}
        variant={confirmTarget?.action === 'pause' ? 'danger' : 'primary'}
        loading={mutating}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
