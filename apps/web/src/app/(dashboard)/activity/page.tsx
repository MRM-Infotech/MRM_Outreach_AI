'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { RefreshCw, ScrollText, Search } from 'lucide-react';
import { auditLogSchema, type AuditLogRecord } from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { useCan } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
  StatusChip,
} from '@/components/ui/StatePanels';

const auditLogsListSchema = z.union([
  z.array(auditLogSchema),
  z.object({ logs: z.array(auditLogSchema).default([]) }).transform((v) => v.logs),
  z.object({ data: z.array(auditLogSchema).default([]) }).transform((v) => v.data),
]);

export default function ActivityLogPage() {
  const canViewLogs = useCan('admin:audit_logs');

  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiRequest('/audit-logs', {
      method: 'GET',
      schema: auditLogsListSchema,
    });
    if (res.ok && res.data) {
      setLogs(res.data);
    } else {
      setError(res.error);
      setRequestId(res.requestId);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (canViewLogs) {
      void loadLogs();
    } else {
      setLoading(false);
    }
  }, [canViewLogs, loadLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((entry) => {
      const hay = [entry.action, entry.actorEmail, entry.entityType, entry.entityId]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [logs, search]);

  if (!canViewLogs) {
    return (
      <ForbiddenState message="Viewing workspace audit logs and security activity is restricted to Admins." />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            Activity &amp; Audit Log
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Immutable record of sensitive user, lead, draft, campaign, and API key actions in this workspace.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={loadLogs}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ScrollText className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
            <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
              Audit Events ({filtered.length})
            </h2>
          </div>
          <div className="relative w-full max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#464555]"
              aria-hidden="true"
            />
            <label htmlFor="audit-log-search" className="sr-only">
              Filter audit events
            </label>
            <input
              id="audit-log-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by action, actor, or entity..."
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] py-1.5 pr-3 pl-9 text-xs text-[#1B1B24]"
            />
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : error ? (
          <ErrorState message={error} requestId={requestId} onRetry={loadLogs} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No matching audit events"
            description="Workspace security and workflow events will appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
            <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
              <thead className="bg-[#F8F7FC] text-[#464555]">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Action</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Actor</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Entity</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0F4] bg-white">
                {filtered.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-3.5 py-2.5">
                      <StatusChip tone="info" label={entry.action} />
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[#1B1B24]">
                      {entry.actorEmail ?? 'system'}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[#464555]">
                      {entry.entityType ?? 'Workspace'}
                      {entry.entityId ? ` (${entry.entityId})` : ''}
                    </td>
                    <td className="px-3.5 py-2.5 text-[#464555]">
                      {new Date(entry.createdAt).toLocaleString()}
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
