'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { Ban, Plus, Search, Trash2 } from 'lucide-react';
import {
  suppressionsResponseSchema,
  type SuppressionRecord,
} from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { useCan } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
  StatusChip,
} from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';

const addSuppressionSchema = z.object({
  email: z.string().trim().email('Enter a valid email address to suppress.'),
  reason: z.enum(['MANUAL', 'UNSUBSCRIBE', 'HARD_BOUNCE', 'COMPLAINT', 'DO_NOT_CONTACT']),
});

export function SuppressionsManager() {
  const canManage = useCan('suppressions:manage');
  const toast = useToast();

  const [entries, setEntries] = useState<SuppressionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [reasonInput, setReasonInput] = useState<
    'MANUAL' | 'UNSUBSCRIBE' | 'HARD_BOUNCE' | 'COMPLAINT' | 'DO_NOT_CONTACT'
  >('MANUAL');
  const [formError, setFormError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const [removeTarget, setRemoveTarget] = useState<SuppressionRecord | null>(null);
  const [removing, setRemoving] = useState(false);

  const loadSuppressions = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiRequest('/suppressions', {
      method: 'GET',
      schema: suppressionsResponseSchema,
    });
    if (res.ok && res.data) {
      setEntries(res.data.entries);
    } else {
      setError(res.error);
      setRequestId(res.requestId);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (canManage) {
      void loadSuppressions();
    } else {
      setLoading(false);
    }
  }, [canManage, loadSuppressions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((item) => {
      const hay = [item.normalizedEmail, item.email, item.reason, item.details]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [entries, search]);

  if (!canManage) {
    return (
      <ForbiddenState message="Managing the global email suppression list is restricted to Admins." />
    );
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adding) return;
    setFormError(null);

    const parsed = addSuppressionSchema.safeParse({
      email: emailInput,
      reason: reasonInput,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid input.');
      return;
    }

    setAdding(true);
    const res = await apiRequest('/suppressions', {
      method: 'POST',
      body: parsed.data,
    });
    setAdding(false);

    if (res.ok) {
      toast.success(`Added ${parsed.data.email} to suppression list.`);
      setEmailInput('');
      await loadSuppressions();
    } else {
      setFormError(res.error ?? 'Could not add email to suppression list.');
    }
  };

  const handleRemove = async () => {
    if (!removeTarget || removing) return;
    setRemoving(true);
    const res = await apiRequest(`/suppressions/${encodeURIComponent(removeTarget.id)}`, {
      method: 'DELETE',
    });
    setRemoving(false);

    if (res.ok) {
      toast.success(`Removed ${removeTarget.normalizedEmail} from suppression list.`);
      setRemoveTarget(null);
      await loadSuppressions();
    } else {
      toast.error(res.error ?? 'Could not remove suppression entry.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
          Suppression List
        </h1>
        <p className="mt-1 text-sm text-[#464555]">
          Emails listed here are permanently blocked from outbound campaigns due to unsubscribes, hard bounces, complaints, or manual opt-outs.
        </p>
      </div>

      {/* Add Form */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Ban className="h-4 w-4 text-[#93000A]" aria-hidden="true" />
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
            Add Email to Do-Not-Contact List
          </h2>
        </div>

        <form onSubmit={handleAdd} noValidate className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label htmlFor="sup-email" className="sr-only">
              Email address
            </label>
            <input
              id="sup-email"
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="contact@domain.example"
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
            />
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="sup-reason" className="sr-only">
              Suppression reason
            </label>
            <select
              id="sup-reason"
              value={reasonInput}
              onChange={(e) =>
                setReasonInput(
                  e.target.value as
                    | 'MANUAL'
                    | 'UNSUBSCRIBE'
                    | 'HARD_BOUNCE'
                    | 'COMPLAINT'
                    | 'DO_NOT_CONTACT',
                )
              }
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
            >
              <option value="MANUAL">Manual Suppression</option>
              <option value="UNSUBSCRIBE">Recipient Unsubscribe</option>
              <option value="HARD_BOUNCE">Hard Bounce</option>
              <option value="COMPLAINT">Spam Complaint</option>
              <option value="DO_NOT_CONTACT">Do Not Contact Request</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" variant="primary" className="w-full" loading={adding} loadingText="Adding...">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </Button>
          </div>
        </form>

        {formError && (
          <p role="alert" className="text-xs font-medium text-[#93000A]">
            {formError}
          </p>
        )}
      </section>

      {/* Search + Table */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
            Suppressed Addresses ({filtered.length})
          </h2>
          <div className="relative w-full max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#464555]"
              aria-hidden="true"
            />
            <label htmlFor="sup-search" className="sr-only">
              Search suppressed addresses
            </label>
            <input
              id="sup-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search email or reason..."
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] py-1.5 pr-3 pl-9 text-xs text-[#1B1B24]"
            />
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : error ? (
          <ErrorState message={error} requestId={requestId} onRetry={loadSuppressions} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No suppressed addresses found"
            description="Unsubscribes, hard bounces, complaints, and manually suppressed contacts appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
            <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
              <thead className="bg-[#F8F7FC] text-[#464555]">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Email Address</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Reason</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Details</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Added</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0F4] bg-white">
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3.5 py-2.5 font-mono font-medium text-[#1B1B24]">
                      {item.normalizedEmail}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <StatusChip
                        tone={
                          item.reason === 'COMPLAINT' || item.reason === 'HARD_BOUNCE'
                            ? 'danger'
                            : item.reason === 'UNSUBSCRIBE'
                              ? 'warning'
                              : 'neutral'
                        }
                        label={item.reason}
                      />
                    </td>
                    <td className="px-3.5 py-2.5 text-[#464555]">{item.details ?? '—'}</td>
                    <td className="px-3.5 py-2.5 text-[#464555]">
                      {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove ${item.normalizedEmail} from suppression list`}
                        onClick={() => setRemoveTarget(item)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#93000A]" aria-hidden="true" />
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove address from suppression list?"
        description={`Removing "${removeTarget?.normalizedEmail ?? ''}" will allow future outreach campaigns to email this address again. Only proceed if the recipient explicitly opted back in.`}
        confirmLabel="Confirm Remove"
        variant="danger"
        loading={removing}
        onConfirm={handleRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}
