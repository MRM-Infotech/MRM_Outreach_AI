'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import { Compass, Download, Grid3x3, MapPin, Play, Sparkles } from 'lucide-react';
import { searchRunSchema, type SearchRunRecord } from '@/contracts';
import { apiRequest, downloadAuthenticatedBlob } from '@/lib/api-client';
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

const searchRunsListSchema = z.union([
  z.array(searchRunSchema),
  z.object({ runs: z.array(searchRunSchema).default([]) }).transform((v) => v.runs),
  z.object({ data: z.array(searchRunSchema).default([]) }).transform((v) => v.data),
]);

const createSearchRunFormSchema = z.object({
  area: z.string().trim().min(2, 'Enter a city, district, or area name.'),
  category: z.string().trim().min(2, 'Enter a business category (e.g. Dental Clinic).'),
  keyword: z.string().trim().max(120).optional().default(''),
  excludeFunctionalWebsites: z.boolean().default(true),
});

export default function AreaSearchPage() {
  const canSearch = useCan('search:run');
  const toast = useToast();

  const [area, setArea] = useState('');
  const [category, setCategory] = useState('');
  const [keyword, setKeyword] = useState('');
  const [excludeFunctionalWebsites, setExcludeFunctionalWebsites] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Prompt & Location Lead Discovery state
  const [discoverPrompt, setDiscoverPrompt] = useState('');
  const [discoverNiche, setDiscoverNiche] = useState('');
  const [discoverLocation, setDiscoverLocation] = useState('');
  const [discoverLimit, setDiscoverLimit] = useState(15);
  const [discovering, setDiscovering] = useState(false);
  const [discoveredLeads, setDiscoveredLeads] = useState<
    Array<{
      id: string;
      businessName: string;
      businessEmail?: string | null;
      businessPhone?: string | null;
      website?: string | null;
      location?: string | null;
    }>
  >([]);
  const [discoverProvider, setDiscoverProvider] = useState<string | null>(null);

  const [runs, setRuns] = useState<SearchRunRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [notAvailable, setNotAvailable] = useState(false);

  const loadRuns = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotAvailable(false);

    const res = await apiRequest('/search/runs', {
      method: 'GET',
      schema: searchRunsListSchema,
      maxGetRetries: 0,
    });

    if (res.ok && res.data) {
      setRuns(res.data);
    } else if (res.status === 404 || res.status === 501) {
      setNotAvailable(true);
    } else {
      setError(res.error);
      setRequestId(res.requestId);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (canSearch) {
      void loadRuns();
    } else {
      setLoading(false);
    }
  }, [canSearch, loadRuns]);

  if (!canSearch) {
    return (
      <ForbiddenState message="Starting area lead searches requires Manager or Admin permissions." />
    );
  }

  const handleDiscoverLeads = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!discoverNiche.trim() || !discoverLocation.trim()) {
      toast.error('Please enter both Niche and Location.');
      return;
    }
    setDiscovering(true);
    const res = await apiRequest<{
      provider?: string;
      totalFound?: number;
      totalSaved?: number;
      leads?: Array<{
        id: string;
        businessName: string;
        businessEmail?: string | null;
        businessPhone?: string | null;
        website?: string | null;
        location?: string | null;
      }>;
    }>('/leads/discover', {
      method: 'POST',
      body: {
        prompt: discoverPrompt.trim() || undefined,
        niche: discoverNiche.trim(),
        location: discoverLocation.trim(),
        limit: discoverLimit,
      },
      timeoutMs: 30000,
    });
    setDiscovering(false);
    if (res.ok && res.data) {
      setDiscoveredLeads(res.data.leads ?? []);
      setDiscoverProvider(res.data.provider ?? null);
      toast.success(
        `Found ${res.data.totalFound ?? 0} leads (${res.data.totalSaved ?? 0} new saved).`,
      );
    } else {
      toast.error(res.error ?? 'Lead discovery failed.');
    }
  };

  const handleExportFormat = async (format: 'xlsx' | 'csv') => {
    const params = new URLSearchParams({ format });
    if (discoverNiche.trim()) params.set('niche', discoverNiche.trim());
    if (discoverLocation.trim()) params.set('location', discoverLocation.trim());
    const result = await downloadAuthenticatedBlob(
      `/leads/export?${params.toString()}`,
      `mrm-outreach-leads.${format}`,
    );
    if (result.ok) {
      toast.success(`Exported leads as ${format.toUpperCase()}.`);
    } else {
      toast.error(result.error ?? `Failed to export ${format.toUpperCase()}.`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFieldErrors({});

    const parsed = createSearchRunFormSchema.safeParse({
      area,
      category,
      keyword,
      excludeFunctionalWebsites,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        next[key] = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    setSubmitting(true);
    const res = await apiRequest('/search/runs', {
      method: 'POST',
      body: {
        area: parsed.data.area,
        category: parsed.data.category,
        keyword: parsed.data.keyword || undefined,
        excludeFunctionalWebsites: parsed.data.excludeFunctionalWebsites,
      },
    });
    setSubmitting(false);

    if (res.ok) {
      toast.success(`Area search queued for ${parsed.data.category} in ${parsed.data.area}.`);
      setArea('');
      setCategory('');
      setKeyword('');
      await loadRuns();
    } else if (res.status === 404 || res.status === 501) {
      setNotAvailable(true);
    } else {
      toast.error(res.error ?? 'Could not start area search.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            Area Lead Search
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Discover local businesses by area and category with grid-cell coverage tracking and optional functional-website exclusion.
          </p>
        </div>
        <Link
          href="/leads"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E3E0F4] bg-white px-3.5 py-2 text-xs font-medium text-[#1B1B24] hover:bg-[#F5F2FF] sm:min-h-[36px]"
        >
          Browse Collected Leads
        </Link>
      </div>

      {notAvailable && (
        <NotAvailableState
          feature="Area search runs"
          endpoint="GET/POST /api/search/runs"
          gapId="GAP-F3-04"
        />
      )}

      {/* Prompt & Location Lead Discovery */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
            <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
              Prompt &amp; Location Lead Generator
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleExportFormat('xlsx')}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Excel (.xlsx)
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleExportFormat('csv')}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </Button>
          </div>
        </div>

        <form onSubmit={handleDiscoverLeads} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="md:col-span-2">
              <label htmlFor="discover-prompt" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Custom Prompt (Optional)
              </label>
              <input
                id="discover-prompt"
                type="text"
                value={discoverPrompt}
                onChange={(e) => setDiscoverPrompt(e.target.value)}
                placeholder="e.g. Dental clinics needing modern booking websites"
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              />
            </div>
            <div>
              <label htmlFor="discover-niche" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Niche / Industry <span className="text-[#93000A]">*</span>
              </label>
              <input
                id="discover-niche"
                type="text"
                value={discoverNiche}
                onChange={(e) => setDiscoverNiche(e.target.value)}
                placeholder="e.g. Dental Clinic"
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              />
            </div>
            <div>
              <label htmlFor="discover-location" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Location <span className="text-[#93000A]">*</span>
              </label>
              <input
                id="discover-location"
                type="text"
                value={discoverLocation}
                onChange={(e) => setDiscoverLocation(e.target.value)}
                placeholder="e.g. Sylhet, Bangladesh"
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="discover-limit" className="text-xs font-medium text-[#464555]">
                Lead Count:
              </label>
              <input
                id="discover-limit"
                type="number"
                min={1}
                max={30}
                value={discoverLimit}
                onChange={(e) => setDiscoverLimit(Number(e.target.value) || 15)}
                className="w-20 rounded-lg border border-[#E3E0F4] bg-white px-2.5 py-1.5 text-sm text-[#1B1B24]"
              />
              {discoverProvider && (
                <span className="rounded-full bg-[#F5F2FF] px-2.5 py-0.5 text-[11px] font-medium text-[#3525CD]">
                  Engine: {discoverProvider}
                </span>
              )}
            </div>
            <Button
              type="submit"
              variant="primary"
              loading={discovering}
              loadingText="Finding Leads..."
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Find Leads
            </Button>
          </div>
        </form>

        {discoveredLeads.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9FE] text-[#464555]">
                <tr>
                  <th className="px-3 py-2 font-semibold">Company</th>
                  <th className="px-3 py-2 font-semibold">Email</th>
                  <th className="px-3 py-2 font-semibold">Phone</th>
                  <th className="px-3 py-2 font-semibold">Website</th>
                  <th className="px-3 py-2 font-semibold">Location</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAF8]">
                {discoveredLeads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-[#FAF9FE]">
                    <td className="px-3 py-2 font-medium text-[#1B1B24]">
                      <Link href={`/leads/${lead.id}`} className="hover:text-[#3525CD] hover:underline">
                        {lead.businessName}
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-[#464555]">{lead.businessEmail || '—'}</td>
                    <td className="px-3 py-2 text-[#464555]">{lead.businessPhone || '—'}</td>
                    <td className="px-3 py-2 text-[#464555]">{lead.website || '—'}</td>
                    <td className="px-3 py-2 text-[#464555]">{lead.location || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Search Form */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Compass className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">New Area Search Run</h2>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label htmlFor="search-area" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Area / City <span className="text-[#93000A]">*</span>
              </label>
              <input
                id="search-area"
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="e.g. Banani, Dhaka"
                aria-invalid={Boolean(fieldErrors.area)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              />
              {fieldErrors.area && (
                <p className="mt-1 text-xs text-[#93000A]">{fieldErrors.area}</p>
              )}
            </div>

            <div>
              <label htmlFor="search-category" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Business Category <span className="text-[#93000A]">*</span>
              </label>
              <input
                id="search-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Dental Clinic, Restaurant"
                aria-invalid={Boolean(fieldErrors.category)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              />
              {fieldErrors.category && (
                <p className="mt-1 text-xs text-[#93000A]">{fieldErrors.category}</p>
              )}
            </div>

            <div>
              <label htmlFor="search-keyword" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Keyword Filter (Optional)
              </label>
              <input
                id="search-keyword"
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="e.g. orthodontics, catering"
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#1B1B24]">
              <input
                type="checkbox"
                checked={excludeFunctionalWebsites}
                onChange={(e) => setExcludeFunctionalWebsites(e.target.checked)}
                className="h-4 w-4 rounded border-[#E3E0F4] text-[#3525CD]"
              />
              <span>
                Exclude businesses that already have a healthy, functional website
              </span>
            </label>

            <Button type="submit" variant="primary" loading={submitting} loadingText="Starting...">
              <Play className="h-4 w-4" aria-hidden="true" />
              Start Area Search
            </Button>
          </div>
        </form>
      </section>

      {/* Runs List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
            Search Runs &amp; Grid Coverage
          </h2>
          <Button variant="ghost" size="sm" onClick={loadRuns}>
            Refresh
          </Button>
        </div>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : error ? (
          <ErrorState message={error} requestId={requestId} onRetry={loadRuns} />
        ) : runs.length === 0 ? (
          <EmptyState
            title="No area search runs yet"
            description="Submit an area and business category above to collect leads across geographic grid cells."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {runs.map((run) => (
              <article
                key={run.id}
                className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <MapPin className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
                      <h3 className="font-headline text-sm font-semibold text-[#1B1B24]">
                        {run.category} in {run.area}
                      </h3>
                      {run.keyword && (
                        <span className="rounded bg-[#F2EFFF] px-2 py-0.5 text-[11px] font-medium text-[#3525CD]">
                          keyword: {run.keyword}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#464555]">
                      {run.excludeFunctionalWebsites
                        ? 'Excluding functional websites'
                        : 'Including all website types'}
                      {run.createdAt ? ` • Started ${new Date(run.createdAt).toLocaleString()}` : ''}
                    </p>
                  </div>
                  <StatusChip
                    tone={
                      run.status === 'COMPLETED'
                        ? 'success'
                        : run.status === 'FAILED'
                          ? 'danger'
                          : 'info'
                    }
                    label={run.status}
                  />
                </div>

                {/* Progress + Grid Coverage */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#464555]">
                    <span className="inline-flex items-center gap-1.5">
                      <Grid3x3 className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
                      Grid coverage: <strong className="font-mono text-[#1B1B24]">{run.gridCellsCompleted}/{run.gridCellsTotal}</strong> cells scanned
                    </span>
                    <span className="font-mono font-semibold text-[#1B1B24]">{run.progressPct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE6F4]">
                    <div
                      className="h-full rounded-full bg-[#3525CD]"
                      style={{ width: `${run.progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E0F4] pt-3 text-xs">
                  <div className="flex flex-wrap gap-4 text-[#464555]">
                    <span>
                      Found: <strong className="font-mono text-[#1B1B24]">{run.foundCount}</strong>
                    </span>
                    <span>
                      Created: <strong className="font-mono text-[#14532D]">{run.createdCount}</strong>
                    </span>
                    <span>
                      Skipped: <strong className="font-mono text-[#78350F]">{run.skippedCount}</strong>
                    </span>
                  </div>
                  <Link
                    href="/leads"
                    className="font-medium text-[#3525CD] hover:underline"
                  >
                    Inspect leads
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
