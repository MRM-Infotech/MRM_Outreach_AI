'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { z } from 'zod';
import {
  AlertTriangle,
  ArrowLeft,
  Mail,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  campaignSchema,
  deliveryEventSchema,
  type CampaignRecord,
  type DeliveryEventRecord,
} from '@/contracts';
import { generateCampaignDraftsAction } from '@/actions/campaigns.actions';
import { apiRequest } from '@/lib/api-client';
import { maskEmailForViewer, useCan } from '@/lib/auth-context';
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

const campaignDetailResponseSchema = z.union([
  z.object({
    campaign: campaignSchema,
    events: z.array(deliveryEventSchema).optional().default([]),
  }),
  campaignSchema.transform((campaign) => ({ campaign, events: [] as DeliveryEventRecord[] })),
]);

function pct(part: number, total: number): string {
  if (!total) return '0.0%';
  return `${((part / total) * 100).toFixed(1)}%`;
}

export default function CampaignDetailPage() {
  const params = useParams();
  const campaignId = typeof params?.id === 'string' ? params.id : '';
  const canManage = useCan('campaigns:manage');
  const canSeeUnmasked = useCan('leads:email_unmasked');
  const toast = useToast();

  const [campaign, setCampaign] = useState<CampaignRecord | null>(null);
  const [events, setEvents] = useState<DeliveryEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [notAvailable, setNotAvailable] = useState(false);

  const [confirmAction, setConfirmAction] = useState<'send' | 'pause' | null>(null);
  const [mutating, setMutating] = useState(false);
  const [generatingDrafts, setGeneratingDrafts] = useState(false);

  const handleGenerateDrafts = async () => {
    if (!campaign || !canManage || generatingDrafts) return;
    setGeneratingDrafts(true);
    const res = await generateCampaignDraftsAction(campaign.id);
    setGeneratingDrafts(false);
    if (res.ok) {
      toast.success('AI email drafts generated for campaign leads.');
      await loadDetail();
    } else {
      toast.error(res.error ?? 'Could not generate AI drafts.');
    }
  };

  const loadDetail = useCallback(async () => {
    if (!campaignId) return;
    setLoading(true);
    setError(null);
    setNotAvailable(false);

    const res = await apiRequest(`/campaigns/${encodeURIComponent(campaignId)}`, {
      method: 'GET',
      schema: campaignDetailResponseSchema,
      maxGetRetries: 0,
    });

    if (res.ok && res.data) {
      setCampaign(res.data.campaign);
      setEvents(res.data.events);
    } else if (res.status === 404 || res.status === 501) {
      setNotAvailable(true);
    } else {
      setError(res.error);
      setRequestId(res.requestId);
    }
    setLoading(false);
  }, [campaignId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleAction = async () => {
    if (!campaign || !confirmAction || !canManage || mutating) return;
    setMutating(true);
    const res = await apiRequest(
      `/campaigns/${encodeURIComponent(campaign.id)}/${confirmAction}`,
      { method: 'POST' },
    );
    setMutating(false);
    setConfirmAction(null);

    if (res.ok) {
      toast.success(confirmAction === 'pause' ? 'Campaign paused.' : 'Campaign started.');
      await loadDetail();
    } else if (res.status === 404 || res.status === 501) {
      setNotAvailable(true);
    } else {
      toast.error(res.error ?? 'Could not update campaign state.');
    }
  };

  if (loading) return <LoadingSkeleton rows={5} />;
  if (notAvailable) {
    return (
      <div className="space-y-4">
        <Link
          href="/campaigns"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3525CD] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Campaigns
        </Link>
        <NotAvailableState
          feature="Campaign detail, delivery events, and pause/resume endpoints"
          endpoint="GET /api/campaigns/:id & POST /api/campaigns/:id/pause"
          gapId="GAP-F6-01"
        />
      </div>
    );
  }
  if (error || !campaign) {
    return (
      <ErrorState
        message={error ?? 'Campaign could not be loaded.'}
        requestId={requestId}
        onRetry={loadDetail}
      />
    );
  }

  const isRunning = campaign.status === 'RUNNING' || campaign.status === 'ACTIVE';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            href="/campaigns"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3525CD] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Campaigns
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
              {campaign.name}
            </h1>
            <StatusChip
              tone={
                isRunning
                  ? 'success'
                  : campaign.status === 'PAUSED'
                    ? 'warning'
                    : campaign.status === 'FAILED'
                      ? 'danger'
                      : 'info'
              }
              label={campaign.status}
            />
          </div>
          <p className="text-xs text-[#464555]">
            Sender: <span className="font-mono text-[#1B1B24]">{campaign.senderIdentity ?? 'Default SES'}</span> •
            Daily cap: <span className="font-mono text-[#1B1B24]">{campaign.dailyLimit}/day</span> •
            Window: <span className="font-mono">{campaign.sendWindow} ({campaign.timezone})</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={loadDetail}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
          {canManage && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={generatingDrafts}
              onClick={() => void handleGenerateDrafts()}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
              Generate AI Drafts
            </Button>
          )}
          <Link
            href="/email-studio"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E3E0F4] bg-white px-3 py-1.5 text-xs font-medium text-[#1B1B24] hover:bg-[#F5F2FF]"
          >
            <Mail className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
            Review Drafts
          </Link>
          {canManage && (
            <Button
              variant={isRunning ? 'danger' : 'primary'}
              size="sm"
              onClick={() => setConfirmAction(isRunning ? 'pause' : 'send')}
            >
              {isRunning ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  Pause Campaign
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  {campaign.status === 'PAUSED' ? 'Resume Campaign' : 'Start Campaign'}
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Auto-Pause Alert Banner */}
      {campaign.autoPauseReason && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-[#BA1A1A]/40 bg-[#FFDAD6] p-4 text-sm text-[#93000A]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Automatic Deliverability Pause Triggered</p>
            <p className="mt-0.5 text-xs">{campaign.autoPauseReason}</p>
          </div>
        </div>
      )}

      {/* Delivery Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs text-[#464555]">Sent</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#1B1B24]">{campaign.sentCount}</p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs text-[#464555]">Delivered</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#14532D]">
            {campaign.deliveredCount}
          </p>
          <p className="font-mono text-xs text-[#464555]">
            {pct(campaign.deliveredCount, campaign.sentCount)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs text-[#464555]">Hard Bounces</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#93000A]">
            {campaign.hardBounceCount}
          </p>
          <p className="font-mono text-xs text-[#464555]">
            {pct(campaign.hardBounceCount, campaign.sentCount)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs text-[#464555]">Complaints</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#93000A]">
            {campaign.complaintCount}
          </p>
          <p className="font-mono text-xs text-[#464555]">
            {pct(campaign.complaintCount, campaign.sentCount)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs text-[#464555]">Unsubscribes</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#1B1B24]">
            {campaign.unsubscribeCount}
          </p>
          <p className="font-mono text-xs text-[#464555]">
            {pct(campaign.unsubscribeCount, campaign.sentCount)}
          </p>
        </div>
      </div>

      {/* Live Delivery Events */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
        <div>
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
            Delivery Events &amp; Per-Lead Status ({events.length})
          </h2>
          <p className="text-xs text-[#464555]">
            Amazon SES notifications including deliveries, hard bounces, complaints, and opt-outs.
          </p>
        </div>

        {events.length === 0 ? (
          <EmptyState
            title="No delivery events yet"
            description="Events will stream here as approved emails are dispatched through Amazon SES."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
            <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
              <thead className="bg-[#F8F7FC] text-[#464555]">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Lead</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Recipient Email</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Event</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Details</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0F4] bg-white">
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="px-3.5 py-2.5 font-medium text-[#1B1B24]">{ev.leadName}</td>
                    <td className="px-3.5 py-2.5 font-mono text-[#464555]">
                      {canSeeUnmasked ? ev.leadEmail : maskEmailForViewer(ev.leadEmail)}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <StatusChip
                        tone={
                          ev.type === 'DELIVERED' || ev.type === 'OPENED'
                            ? 'success'
                            : ev.type === 'BOUNCED' || ev.type === 'COMPLAINT' || ev.type === 'FAILED'
                              ? 'danger'
                              : ev.type === 'UNSUBSCRIBED'
                                ? 'warning'
                                : 'info'
                        }
                        label={ev.type}
                      />
                    </td>
                    <td className="px-3.5 py-2.5 text-[#464555]">{ev.detail ?? '—'}</td>
                    <td className="px-3.5 py-2.5 text-[#464555]">
                      {new Date(ev.occurredAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction === 'pause' ? 'Pause this campaign?' : 'Start / resume this campaign?'}
        description={
          confirmAction === 'pause'
            ? 'All pending outreach sends for this campaign will stop until resumed.'
            : 'Messages will dispatch within your verified SES daily send cap and schedule window.'
        }
        confirmLabel={confirmAction === 'pause' ? 'Pause Campaign' : 'Confirm Start'}
        variant={confirmAction === 'pause' ? 'danger' : 'primary'}
        loading={mutating}
        onConfirm={handleAction}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
