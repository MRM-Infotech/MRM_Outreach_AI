'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { RefreshCw, Server } from 'lucide-react';
import { jobItemSchema, type JobItemRecord } from '@/contracts';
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

const jobsListResponseSchema = z.union([
  z.array(jobItemSchema),
  z.object({ jobs: z.array(jobItemSchema).default([]) }).transform((v) => v.jobs),
  z.object({ data: z.array(jobItemSchema).default([]) }).transform((v) => v.data),
]);

export default function JobsQueuePage() {
  const canViewJobs = useCan('admin:jobs');

  const [jobs, setJobs] = useState<JobItemRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [notAvailable, setNotAvailable] = useState(false);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotAvailable(false);
    const res = await apiRequest('/jobs', {
      method: 'GET',
      schema: jobsListResponseSchema,
      maxGetRetries: 0,
    });
    if (res.ok && res.data) {
      setJobs(res.data);
    } else if (res.status === 404 || res.status === 501) {
      setNotAvailable(true);
    } else {
      setError(res.error);
      setRequestId(res.requestId);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (canViewJobs) {
      void loadJobs();
    } else {
      setLoading(false);
    }
  }, [canViewJobs, loadJobs]);

  const filtered = useMemo(
    () => jobs.filter((j) => (!statusFilter ? true : j.status === statusFilter)),
    [jobs, statusFilter],
  );

  if (!canViewJobs) {
    return (
      <ForbiddenState message="Inspecting background worker queues and dead-letter jobs is restricted to Admins." />
    );
  }

  const counts = {
    queued: jobs.filter((j) => j.status === 'QUEUED').length,
    running: jobs.filter((j) => j.status === 'RUNNING').length,
    failed: jobs.filter((j) => j.status === 'FAILED').length,
    dead: jobs.filter((j) => j.status === 'DEAD').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            Background Jobs Queue
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Monitor queued, running, failed, and dead-letter jobs across lead enrichment, auditing, exports, and sending workers.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={loadJobs}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh Queue
        </Button>
      </div>

      {notAvailable && (
        <NotAvailableState
          feature="Unified background jobs & dead-letter queue endpoint"
          endpoint="GET /api/jobs"
          gapId="GAP-F7-02"
        />
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs text-[#464555]">Queued</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#1B1B24]">{counts.queued}</p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs text-[#464555]">Running</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#3525CD]">{counts.running}</p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs text-[#464555]">Failed (Retrying)</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#78350F]">{counts.failed}</p>
        </div>
        <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
          <p className="text-xs text-[#464555]">Dead Letter</p>
          <p className="mt-1 font-headline text-2xl font-bold text-[#93000A]">{counts.dead}</p>
        </div>
      </div>

      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
            <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
              Worker Jobs ({filtered.length})
            </h2>
          </div>
          <div>
            <label htmlFor="jobs-status-filter" className="sr-only">
              Filter by job status
            </label>
            <select
              id="jobs-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-[#E3E0F4] bg-white px-3 py-1.5 text-xs text-[#1B1B24]"
            >
              <option value="">All statuses</option>
              <option value="QUEUED">QUEUED</option>
              <option value="RUNNING">RUNNING</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="FAILED">FAILED</option>
              <option value="DEAD">DEAD</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : error ? (
          <ErrorState message={error} requestId={requestId} onRetry={loadJobs} />
        ) : filtered.length === 0 && !notAvailable ? (
          <EmptyState
            title="No background jobs in this status"
            description="Jobs appear here when imports, area searches, AI audits, exports, or campaigns execute."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
            <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
              <thead className="bg-[#F8F7FC] text-[#464555]">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Queue</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Job</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Status</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Attempts</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Error</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0F4] bg-white">
                {filtered.map((job) => (
                  <tr key={job.id}>
                    <td className="px-3.5 py-2.5 font-mono font-medium text-[#3525CD]">{job.queue}</td>
                    <td className="px-3.5 py-2.5 font-medium text-[#1B1B24]">{job.name}</td>
                    <td className="px-3.5 py-2.5">
                      <StatusChip
                        tone={
                          job.status === 'COMPLETED'
                            ? 'success'
                            : job.status === 'DEAD' || job.status === 'FAILED'
                              ? 'danger'
                              : 'info'
                        }
                        label={job.status}
                      />
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[#1B1B24]">{job.attempts}</td>
                    <td className="px-3.5 py-2.5 text-[#93000A]">{job.errorMessage ?? '—'}</td>
                    <td className="px-3.5 py-2.5 text-[#464555]">
                      {new Date(job.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
