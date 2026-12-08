'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Mail, MapPin, RefreshCw, Tag } from 'lucide-react';
import {
  leadsListResponseSchema,
  type LeadRecord,
  type LeadStatus,
} from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { maskEmailForViewer, useCan } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingSkeleton } from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';

const STAGES: Array<{ key: LeadStatus; title: string }> = [
  { key: 'NEW', title: 'New Leads' },
  { key: 'QUALIFIED', title: 'Qualified' },
  { key: 'CONTACTED', title: 'Contacted' },
  { key: 'REPLIED', title: 'Replied' },
  { key: 'CONVERTED', title: 'Converted' },
  { key: 'NOT_INTERESTED', title: 'Not Interested' },
];

export default function PipelinePage() {
  const canWrite = useCan('leads:write');
  const canSeeUnmasked = useCan('leads:email_unmasked');
  const toast = useToast();

  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);

  const loadPipeline = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiRequest('/leads?limit=100', {
      method: 'GET',
      schema: leadsListResponseSchema,
    });
    if (res.ok && res.data) {
      setLeads(res.data.data);
    } else {
      setError(res.error);
      setRequestId(res.requestId);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadPipeline();
  }, [loadPipeline]);

  const handleStageChange = async (leadId: string, nextStatus: LeadStatus) => {
    if (!canWrite) return;
    const prev = leads;
    setLeads((curr) => curr.map((l) => (l.id === leadId ? { ...l, status: nextStatus } : l)));

    const res = await apiRequest(`/leads/${encodeURIComponent(leadId)}`, {
      method: 'PATCH',
      body: { status: nextStatus },
    });
    if (res.ok) {
      toast.success(`Moved lead to ${nextStatus}.`);
    } else {
      setLeads(prev);
      toast.error(res.error ?? 'Could not update lead stage.');
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error) return <ErrorState message={error} requestId={requestId} onRetry={loadPipeline} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            Lead Pipeline
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Track leads across outreach stages. Use the keyboard-accessible stage menu to move leads.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={loadPipeline}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {STAGES.map((stage) => {
          const items = leads.filter((l) => (l.status ?? 'NEW') === stage.key);
          return (
            <section
              key={stage.key}
              className="rounded-xl border border-[#E3E0F4] bg-white p-4 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-[#E3E0F4] pb-2.5">
                <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">{stage.title}</h2>
                <span className="rounded-full bg-[#F2EFFF] px-2 py-0.5 font-mono text-xs font-semibold text-[#3525CD]">
                  {items.length}
                </span>
              </div>

              {items.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#E3E0F4] bg-[#F8F7FC] p-4 text-center text-xs text-[#464555]">
                  No leads in this stage
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {items.map((lead) => (
                    <li
                      key={lead.id}
                      className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/leads/${encodeURIComponent(lead.id)}`}
                          className="text-xs font-semibold text-[#1B1B24] hover:text-[#3525CD] hover:underline"
                        >
                          {lead.businessName}
                        </Link>
                        {canWrite && (
                          <select
                            aria-label={`Change stage for ${lead.businessName}`}
                            value={lead.status ?? 'NEW'}
                            onChange={(e) =>
                              void handleStageChange(lead.id, e.target.value as LeadStatus)
                            }
                            className="rounded border border-[#E3E0F4] bg-white px-1.5 py-0.5 text-[11px] text-[#1B1B24]"
                          >
                            {STAGES.map((s) => (
                              <option key={s.key} value={s.key}>
                                {s.title}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      <div className="space-y-1 text-[11px] text-[#464555]">
                        {lead.businessEmail && (
                          <p className="flex items-center gap-1.5 truncate font-mono">
                            <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>
                              {canSeeUnmasked
                                ? lead.businessEmail
                                : maskEmailForViewer(lead.businessEmail)}
                            </span>
                          </p>
                        )}
                        {lead.city && (
                          <p className="flex items-center gap-1.5">
                            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{lead.city}</span>
                          </p>
                        )}
                        {lead.businessCategory && (
                          <p className="flex items-center gap-1.5">
                            <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{lead.businessCategory}</span>
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
