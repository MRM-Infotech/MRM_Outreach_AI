'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { z } from 'zod';
import { Globe, RefreshCw, ShieldCheck } from 'lucide-react';
import { sendingDomainSchema, type SendingDomainRecord } from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { useCan } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
  NotAvailableState,
  StatusChip,
} from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';

const sendingDomainsResponseSchema = z.union([
  z.array(sendingDomainSchema),
  z.object({ domains: z.array(sendingDomainSchema).default([]) }).transform((v) => v.domains),
  z.object({ data: z.array(sendingDomainSchema).default([]) }).transform((v) => v.data),
]);

function dnsTone(status: 'PASS' | 'FAIL' | 'PENDING') {
  return status === 'PASS' ? 'success' : status === 'FAIL' ? 'danger' : 'warning';
}

export default function SendingAccountsPage() {
  const canManageSending = useCan('sending:manage');
  const toast = useToast();

  const [domains, setDomains] = useState<SendingDomainRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [notAvailable, setNotAvailable] = useState(false);
  const [recheckingId, setRecheckingId] = useState<string | null>(null);

  const loadDomains = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotAvailable(false);
    const res = await apiRequest('/sending-accounts', {
      method: 'GET',
      schema: sendingDomainsResponseSchema,
      maxGetRetries: 0,
    });
    if (res.ok && res.data) {
      setDomains(res.data);
    } else if (res.status === 404 || res.status === 501) {
      setNotAvailable(true);
    } else {
      setError(res.error);
      setRequestId(res.requestId);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (canManageSending) {
      void loadDomains();
    } else {
      setLoading(false);
    }
  }, [canManageSending, loadDomains]);

  if (!canManageSending) {
    return (
      <ForbiddenState message="Managing SES sending domains, DNS records, and warm-up schedules is restricted to Admins." />
    );
  }

  const handleRecheckDns = async (domain: SendingDomainRecord) => {
    if (recheckingId) return;
    setRecheckingId(domain.id);
    const res = await apiRequest(
      `/sending-accounts/${encodeURIComponent(domain.id)}/recheck-dns`,
      { method: 'POST', schema: sendingDomainSchema },
    );
    setRecheckingId(null);

    if (res.ok && res.data) {
      setDomains((prev) => prev.map((d) => (d.id === domain.id ? res.data! : d)));
      toast.success(`DNS verification refreshed for ${domain.domain}.`);
    } else if (res.status === 404 || res.status === 501) {
      setNotAvailable(true);
    } else {
      toast.error(res.error ?? 'DNS verification check failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            Sending Domains &amp; Identities
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Verify SPF, DKIM, and DMARC records and monitor domain warm-up daily caps before dispatching outreach campaigns.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={loadDomains}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh Status
        </Button>
      </div>

      {notAvailable && (
        <NotAvailableState
          feature="SES sending domain DNS verification"
          endpoint="GET /api/sending-accounts & POST /api/sending-accounts/:id/recheck-dns"
          gapId="GAP-F6-02"
        />
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : error ? (
        <ErrorState message={error} requestId={requestId} onRetry={loadDomains} />
      ) : domains.length === 0 && !notAvailable ? (
        <EmptyState
          title="No sending domains configured"
          description="Verify a domain identity in Amazon SES to connect it to this workspace."
        />
      ) : (
        <div className="space-y-4">
          {domains.map((dom) => {
            const pct = dom.dailyCap > 0 ? Math.min(100, Math.round((dom.usedToday / dom.dailyCap) * 100)) : 0;
            return (
              <article
                key={dom.id}
                className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Globe className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
                      <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
                        {dom.domain}
                      </h2>
                      <StatusChip tone="info" label={dom.warmupStage} />
                    </div>
                    <p className="text-xs text-[#464555]">
                      From: <span className="font-medium text-[#1B1B24]">{dom.fromName}</span>{' '}
                      &lt;<span className="font-mono">{dom.fromEmail}</span>&gt;
                    </p>
                    {dom.lastCheckedAt && (
                      <p className="text-[11px] text-[#464555]">
                        Last DNS check: {new Date(dom.lastCheckedAt).toLocaleString()}
                      </p>
                    )}
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    loading={recheckingId === dom.id}
                    loadingText="Checking DNS..."
                    onClick={() => handleRecheckDns(dom)}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Recheck DNS
                  </Button>
                </div>

                {/* DNS Auth Checks */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="flex items-center justify-between rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-[#1B1B24]">SPF Record</span>
                    <StatusChip tone={dnsTone(dom.spfStatus)} label={dom.spfStatus} />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-[#1B1B24]">DKIM Signing</span>
                    <StatusChip tone={dnsTone(dom.dkimStatus)} label={dom.dkimStatus} />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-[#1B1B24]">DMARC Policy</span>
                    <StatusChip tone={dnsTone(dom.dmarcStatus)} label={dom.dmarcStatus} />
                  </div>
                </div>

                {/* Daily Warm-Up Quota */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-[#464555]">
                    <span>Daily Warm-Up Usage</span>
                    <span className="font-mono text-[#1B1B24]">
                      {dom.usedToday} / {dom.dailyCap} sent today ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE6F4]">
                    <div
                      className="h-full rounded-full bg-[#3525CD]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
