'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BarChart3, RefreshCw, Table2 } from 'lucide-react';
import {
  campaignsListSchema,
  leadsListResponseSchema,
  usageSummarySchema,
  type CampaignRecord,
  type LeadRecord,
  type UsageSummary,
} from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { useCan } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingSkeleton, StatusChip } from '@/components/ui/StatePanels';

export function AnalyticsDashboard() {
  const canReadUsage = useCan('usage:read');

  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [totalLeads, setTotalLeads] = useState(0);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [showTablesOnly, setShowTablesOnly] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);

    const [leadsRes, campsRes, usageRes] = await Promise.all([
      apiRequest('/leads?limit=100', { method: 'GET', schema: leadsListResponseSchema }),
      apiRequest('/campaigns', { method: 'GET', schema: campaignsListSchema }),
      canReadUsage
        ? apiRequest('/usage/analytics', { method: 'GET', schema: usageSummarySchema, maxGetRetries: 0 })
        : Promise.resolve(null),
    ]);

    if (leadsRes.ok && leadsRes.data) {
      setLeads(leadsRes.data.data);
      setTotalLeads(leadsRes.data.meta.total);
    } else if (!leadsRes.ok) {
      setError(leadsRes.error);
      setRequestId(leadsRes.requestId);
    }

    if (campsRes.ok && campsRes.data) {
      setCampaigns(campsRes.data);
    }
    if (usageRes && usageRes.ok && usageRes.data) {
      setUsage(usageRes.data);
    }
    setLoading(false);
  }, [canReadUsage]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const metrics = useMemo(() => {
    const validEmails = leads.filter((l) => l.emailStatus === 'VALID').length;
    const riskyEmails = leads.filter((l) => l.emailStatus === 'RISKY').length;
    const invalidEmails = leads.filter((l) => l.emailStatus === 'INVALID').length;
    const unknownEmails = leads.length - validEmails - riskyEmails - invalidEmails;
    const audited = leads.filter((l) => l.websiteAudits.length > 0).length;
    const contacted = leads.filter((l) =>
      ['CONTACTED', 'REPLIED', 'CONVERTED'].includes(l.status ?? ''),
    ).length;
    const replied = leads.filter((l) => ['REPLIED', 'CONVERTED'].includes(l.status ?? '')).length;

    const websiteBreakdown = [
      { key: 'NO_WEBSITE', label: 'No Website', count: leads.filter((l) => l.websiteClass === 'NO_WEBSITE').length },
      { key: 'SOCIAL_ONLY', label: 'Social Only', count: leads.filter((l) => l.websiteClass === 'SOCIAL_ONLY').length },
      { key: 'BROKEN', label: 'Broken Website', count: leads.filter((l) => l.websiteClass === 'BROKEN').length },
      { key: 'OUTDATED', label: 'Outdated Website', count: leads.filter((l) => l.websiteClass === 'OUTDATED').length },
      { key: 'FUNCTIONAL', label: 'Functional Website', count: leads.filter((l) => l.websiteClass === 'FUNCTIONAL').length },
    ];

    const funnel = [
      { stage: 'Collected Leads', count: leads.length },
      { stage: 'Valid Email Verified', count: validEmails },
      { stage: 'AI Website Audited', count: audited },
      { stage: 'Contacted via Campaign', count: contacted },
      { stage: 'Replied / Converted', count: replied },
    ];

    const totalSent = campaigns.reduce((s, c) => s + c.sentCount, 0);
    const totalDelivered = campaigns.reduce((s, c) => s + c.deliveredCount, 0);
    const totalBounces = campaigns.reduce((s, c) => s + c.hardBounceCount, 0);
    const totalComplaints = campaigns.reduce((s, c) => s + c.complaintCount, 0);

    return {
      validEmails,
      riskyEmails,
      invalidEmails,
      unknownEmails,
      audited,
      contacted,
      replied,
      websiteBreakdown,
      funnel,
      totalSent,
      totalDelivered,
      totalBounces,
      totalComplaints,
    };
  }, [leads, campaigns]);

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error && leads.length === 0) {
    return <ErrorState message={error} requestId={requestId} onRetry={loadAnalytics} />;
  }

  const maxWebsite = Math.max(1, ...metrics.websiteBreakdown.map((w) => w.count));
  const maxFunnel = Math.max(1, metrics.funnel[0]?.count ?? 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            Analytics &amp; Funnel Overview
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Live lead quality, conversion funnel, and deliverability metrics with accessible tabular alternatives for every chart.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowTablesOnly((v) => !v)}
          >
            <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            {showTablesOnly ? 'Show Charts + Tables' : 'Compact Table View'}
          </Button>
          <Button variant="secondary" size="sm" onClick={loadAnalytics}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs font-medium text-[#464555]">Total Leads</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#1B1B24]">{totalLeads}</p>
          <p className="mt-1 text-xs text-[#464555]">
            {metrics.validEmails} valid emails in sample
          </p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs font-medium text-[#464555]">AI Audited Leads</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#3525CD]">{metrics.audited}</p>
          <p className="mt-1 text-xs text-[#464555]">Evidence-linked website reports</p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs font-medium text-[#464555]">Delivered Emails</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#14532D]">
            {metrics.totalDelivered}
          </p>
          <p className="mt-1 text-xs text-[#464555]">
            of {metrics.totalSent} sent across {campaigns.length} campaigns
          </p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs font-medium text-[#464555]">Hard Bounces &amp; Complaints</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#93000A]">
            {metrics.totalBounces} / {metrics.totalComplaints}
          </p>
          <p className="mt-1 text-xs text-[#464555]">Bounces / spam complaints</p>
        </div>
      </div>

      {/* Admin Usage Strip */}
      {usage && (
        <section className="rounded-xl border border-[#E3E0F4] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
              Workspace Quotas &amp; Deliverability Health (Admin)
            </h2>
            <Link href="/settings" className="text-xs font-medium text-[#3525CD] hover:underline">
              Manage Limits
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3">
              <span className="text-[#464555]">LLM Spend (MTD)</span>
              <p className="mt-1 font-mono text-base font-bold text-[#1B1B24]">
                ${usage.llmCostUsd.toFixed(2)} / ${usage.llmMonthlyCapUsd.toFixed(2)}
              </p>
            </div>
            <div className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3">
              <span className="text-[#464555]">Daily Send Quota</span>
              <p className="mt-1 font-mono text-base font-bold text-[#1B1B24]">
                {usage.emailsSentToday} / {usage.dailySendCap}
              </p>
            </div>
            <div className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3">
              <span className="text-[#464555]">Bounce Rate</span>
              <p className="mt-1 font-mono text-base font-bold text-[#1B1B24]">
                {usage.bounceRatePct.toFixed(2)}%
              </p>
            </div>
            <div className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3">
              <span className="text-[#464555]">Complaint Rate</span>
              <p className="mt-1 font-mono text-base font-bold text-[#1B1B24]">
                {usage.complaintRatePct.toFixed(2)}%
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Charts + Mandatory Accessible Table Alternatives */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Website Classification Chart + Table */}
        <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
            <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
              Leads by Website Classification
            </h2>
          </div>

          {!showTablesOnly && (
            <div
              role="img"
              aria-label={`Website classification breakdown across ${leads.length} leads`}
              className="space-y-3"
            >
              {metrics.websiteBreakdown.map((item) => {
                const widthPct = Math.round((item.count / maxWebsite) * 100);
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#1B1B24]">{item.label}</span>
                      <span className="font-mono text-[#464555]">{item.count}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAE6F4]">
                      <div
                        className="h-full rounded-full bg-[#3525CD]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Accessible Data Table Alternative */}
          <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
            <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
              <caption className="sr-only">Leads grouped by website classification</caption>
              <thead className="bg-[#F8F7FC] text-[#464555]">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Website Class</th>
                  <th scope="col" className="px-3 py-2 font-medium">Leads</th>
                  <th scope="col" className="px-3 py-2 font-medium">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0F4] bg-white">
                {metrics.websiteBreakdown.map((item) => (
                  <tr key={item.key}>
                    <td className="px-3 py-2 font-medium text-[#1B1B24]">{item.label}</td>
                    <td className="px-3 py-2 font-mono text-[#1B1B24]">{item.count}</td>
                    <td className="px-3 py-2 font-mono text-[#464555]">
                      {leads.length > 0 ? `${Math.round((item.count / leads.length) * 100)}%` : '0%'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Conversion Funnel Chart + Table */}
        <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
            <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
              Outreach Conversion Funnel
            </h2>
          </div>

          {!showTablesOnly && (
            <div
              role="img"
              aria-label="Outreach conversion funnel from collected leads to replies"
              className="space-y-3"
            >
              {metrics.funnel.map((step) => {
                const widthPct = Math.max(4, Math.round((step.count / maxFunnel) * 100));
                return (
                  <div key={step.stage} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#1B1B24]">{step.stage}</span>
                      <span className="font-mono text-[#464555]">{step.count}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAE6F4]">
                      <div
                        className="h-full rounded-full bg-[#4F46E5]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Accessible Data Table Alternative */}
          <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
            <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
              <caption className="sr-only">Outreach funnel stage counts and conversion share</caption>
              <thead className="bg-[#F8F7FC] text-[#464555]">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Stage</th>
                  <th scope="col" className="px-3 py-2 font-medium">Count</th>
                  <th scope="col" className="px-3 py-2 font-medium">% of Collected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0F4] bg-white">
                {metrics.funnel.map((step) => (
                  <tr key={step.stage}>
                    <td className="px-3 py-2 font-medium text-[#1B1B24]">{step.stage}</td>
                    <td className="px-3 py-2 font-mono text-[#1B1B24]">{step.count}</td>
                    <td className="px-3 py-2 font-mono text-[#464555]">
                      {leads.length > 0 ? `${Math.round((step.count / leads.length) * 100)}%` : '0%'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Campaign Summary Table */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
            Recent Campaign Performance
          </h2>
          <Link href="/campaigns" className="text-xs font-medium text-[#3525CD] hover:underline">
            All Campaigns
          </Link>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
          <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
            <thead className="bg-[#F8F7FC] text-[#464555]">
              <tr>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Campaign</th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Status</th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Sent</th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Delivered</th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Bounces</th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Complaints</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E0F4] bg-white">
              {campaigns.map((camp) => (
                <tr key={camp.id}>
                  <td className="px-3.5 py-2.5 font-medium text-[#1B1B24]">
                    <Link
                      href={`/campaigns/${encodeURIComponent(camp.id)}`}
                      className="hover:text-[#3525CD] hover:underline"
                    >
                      {camp.name}
                    </Link>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <StatusChip
                      tone={
                        camp.status === 'RUNNING' || camp.status === 'ACTIVE'
                          ? 'success'
                          : camp.status === 'PAUSED'
                            ? 'warning'
                            : 'info'
                      }
                      label={camp.status}
                    />
                  </td>
                  <td className="px-3.5 py-2.5 font-mono">{camp.sentCount}</td>
                  <td className="px-3.5 py-2.5 font-mono text-[#14532D]">{camp.deliveredCount}</td>
                  <td className="px-3.5 py-2.5 font-mono text-[#93000A]">{camp.hardBounceCount}</td>
                  <td className="px-3.5 py-2.5 font-mono text-[#93000A]">{camp.complaintCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
