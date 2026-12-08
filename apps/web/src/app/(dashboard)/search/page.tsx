'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import { Compass, Grid3x3, MapPin, Play } from 'lucide-react';
import { searchRunSchema, type SearchRunRecord } from '@/contracts';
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
