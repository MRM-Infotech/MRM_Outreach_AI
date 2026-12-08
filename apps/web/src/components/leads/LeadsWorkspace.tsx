'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpDown,
  Columns3,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  leadsListResponseSchema,
  type EmailValidationStatus,
  type LeadRecord,
  type WebsiteClass,
} from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { exportLeadsAction, validateSelectedEmailsAction } from '@/actions/leads.actions';
import { runDeepUrlCrawlAction } from '@/actions/scraper.actions';
import { leadsService } from '@/services/leads.service';
import { maskEmailForViewer, useCan } from '@/lib/auth-context';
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
import EmailStatusBadge from './EmailStatusBadge';

function safeExternalHref(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

const WEBSITE_CLASS_LABELS: Record<WebsiteClass, string> = {
  NO_WEBSITE: 'No website',
  SOCIAL_ONLY: 'Social only',
  BROKEN: 'Broken site',
  OUTDATED: 'Outdated site',
  FUNCTIONAL: 'Functional',
};

export default function LeadsWorkspace() {
  const canWrite = useCan('leads:write');
  const canDelete = useCan('leads:delete');
  const canExport = useCan('exports:manage');
  const canSeeUnmaskedEmail = useCan('leads:email_unmasked');
  const toast = useToast();

  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [limit] = useState(20);

  const [search, setSearch] = useState('');
  const [emailStatus, setEmailStatus] = useState<'' | EmailValidationStatus>('');
  const [websiteClass, setWebsiteClass] = useState<'' | WebsiteClass>('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'businessName' | 'city'>('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [visibleCols, setVisibleCols] = useState({
    contact: true,
    emailStatus: true,
    websiteClass: true,
    location: true,
    source: false,
  });
  const [showColMenu, setShowColMenu] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);

  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [creatingLead, setCreatingLead] = useState(false);
  const [newLead, setNewLead] = useState({
    businessName: '',
    businessEmail: '',
    businessPhone: '',
    website: '',
    businessCategory: '',
    city: '',
  });

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setForbidden(false);

    const res = await leadsService.list({
      page,
      limit,
      sortBy,
      sortDir,
      search: search.trim() || undefined,
      emailStatus: emailStatus || undefined,
      websiteClass: websiteClass || undefined,
      status: statusFilter || undefined,
      source: sourceFilter || undefined,
    });

    if (res.status === 403) {
      setForbidden(true);
    } else if (!res.ok) {
      setErrorMsg(res.error ?? 'Failed to load leads.');
      setRequestId(res.requestId);
    } else if (res.data) {
      const parsed = leadsListResponseSchema.safeParse(res.data);
      if (parsed.success) {
        setLeads(parsed.data.data);
        setTotal(parsed.data.meta.total);
        setTotalPages(parsed.data.meta.totalPages);
        setSelectedIds(new Set());
      } else {
        setErrorMsg('Unexpected leads response format.');
        setRequestId(res.requestId);
      }
    }
    setLoading(false);
  }, [page, limit, sortBy, sortDir, search, emailStatus, websiteClass, statusFilter, sourceFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadLeads();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadLeads]);

  const toggleSelectAll = () => {
    if (selectedIds.size === leads.length && leads.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(leads.map((l) => l.id)));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkValidate = async () => {
    if (selectedIds.size === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      const res = await validateSelectedEmailsAction(Array.from(selectedIds));
      if (!res.ok) {
        toast.error(res.error ?? 'Email validation failed.');
        return;
      }
      toast.success(`Validated ${selectedIds.size} selected lead emails.`);
      await loadLeads();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDeepEnrich = async () => {
    if (selectedIds.size === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      const res = await runDeepUrlCrawlAction({ leadIds: Array.from(selectedIds) });
      if (!res.ok) {
        toast.error(res.error ?? 'Deep enrichment failed.');
        return;
      }
      toast.success(`Deep enriched ${res.data?.processed ?? selectedIds.size} leads (emails, WhatsApp & tech stack).`);
      await loadLeads();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkStatus = async (nextStatus: string) => {
    if (selectedIds.size === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      const res = await apiRequest('/leads/bulk/status', {
        method: 'POST',
        body: { leadIds: Array.from(selectedIds), status: nextStatus },
      });
      if (!res.ok) {
        toast.error(res.error ?? 'Bulk status update failed.');
        return;
      }
      toast.success(`Updated ${selectedIds.size} leads to ${nextStatus}.`);
      await loadLeads();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLead.businessName.trim() || creatingLead) return;
    setCreatingLead(true);
    const res = await apiRequest('/leads', {
      method: 'POST',
      body: {
        businessName: newLead.businessName.trim(),
        businessEmail: newLead.businessEmail.trim() || undefined,
        businessPhone: newLead.businessPhone.trim() || undefined,
        website: newLead.website.trim() || undefined,
        businessCategory: newLead.businessCategory.trim() || undefined,
        city: newLead.city.trim() || undefined,
      },
    });
    setCreatingLead(false);
    if (!res.ok) {
      toast.error(res.error ?? 'Could not create lead.');
      return;
    }
    toast.success(`Added lead "${newLead.businessName.trim()}".`);
    setNewLead({
      businessName: '',
      businessEmail: '',
      businessPhone: '',
      website: '',
      businessCategory: '',
      city: '',
    });
    setAddModalOpen(false);
    await loadLeads();
  };

  const handleConfirmBulkDelete = async () => {
    if (selectedIds.size === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      const res = await apiRequest('/leads/bulk/delete', {
        method: 'POST',
        body: { leadIds: Array.from(selectedIds) },
      });
      if (!res.ok) {
        toast.error(res.error ?? 'Could not delete leads.');
        return;
      }
      toast.success(`Deleted ${selectedIds.size} leads.`);
      setConfirmDeleteOpen(false);
      await loadLeads();
    } finally {
      setBulkBusy(false);
    }
  };

  if (forbidden) {
    return (
      <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
        <ForbiddenState />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-headline text-2xl font-semibold text-[#1B1B24]">Leads directory</h1>
          <p className="mt-1 text-sm text-[#464555]">
            {total.toLocaleString()} workspace leads. Filter by website class, 4-state email status,
            source, or search across records.
            {!canSeeUnmaskedEmail && ' Email addresses are masked for Viewer access.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setAddModalOpen(true)}
            className="bg-[#3525CD] hover:bg-[#2B1EB0]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Lead
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void loadLeads()} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
          {canExport && (
            <>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() =>
                  void exportLeadsAction('xlsx', {
                    search: search.trim() || undefined,
                  }).then((r) => {
                    if (r.ok) toast.success('Exported leads as XLSX.');
                    else toast.error(r.error ?? 'XLSX export failed.');
                  })
                }
                className="bg-[#3525CD] hover:bg-[#2B1EB0]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export Excel (.xlsx)
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  void exportLeadsAction('csv', {
                    search: search.trim() || undefined,
                  }).then((r) => {
                    if (r.ok) toast.success('Exported leads as CSV.');
                    else toast.error(r.error ?? 'CSV export failed.');
                  })
                }
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export CSV
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filters & Column Controls */}
      <section
        aria-label="Lead filters"
        className="space-y-3 rounded-xl border border-[#E3E0F4] bg-white p-4 shadow-xs"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <label htmlFor="leads-search" className="sr-only">
              Search leads
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#464555]"
              aria-hidden="true"
            />
            <input
              id="leads-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search business, email, city..."
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] py-2 pr-3 pl-9 text-xs text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-website-class" className="sr-only">
              Filter by website class
            </label>
            <select
              id="filter-website-class"
              value={websiteClass}
              onChange={(e) => {
                setWebsiteClass(e.target.value as '' | WebsiteClass);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-2.5 py-2 text-xs text-[#1B1B24]"
            >
              <option value="">All website classes</option>
              <option value="NO_WEBSITE">No website</option>
              <option value="SOCIAL_ONLY">Social only</option>
              <option value="BROKEN">Broken site</option>
              <option value="OUTDATED">Outdated site</option>
              <option value="FUNCTIONAL">Functional</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-email-status" className="sr-only">
              Filter by email status
            </label>
            <select
              id="filter-email-status"
              value={emailStatus}
              onChange={(e) => {
                setEmailStatus(e.target.value as '' | EmailValidationStatus);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-2.5 py-2 text-xs text-[#1B1B24]"
            >
              <option value="">All email states</option>
              <option value="VALID">Valid</option>
              <option value="RISKY">Risky</option>
              <option value="INVALID">Invalid</option>
              <option value="UNKNOWN">Unknown</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-status" className="sr-only">
              Filter by lead status
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-2.5 py-2 text-xs text-[#1B1B24]"
            >
              <option value="">All pipeline statuses</option>
              <option value="NEW">New</option>
              <option value="READY">Ready</option>
              <option value="ANALYZED">Analyzed</option>
              <option value="QUALIFIED">Qualified</option>
              <option value="CONTACTED">Contacted</option>
              <option value="EXCLUDED">Excluded</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-source" className="sr-only">
              Filter by source
            </label>
            <select
              id="filter-source"
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-2.5 py-2 text-xs text-[#1B1B24]"
            >
              <option value="">All sources</option>
              <option value="AREA_SEARCH">Area search</option>
              <option value="CSV_IMPORT">CSV/Excel import</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E0F4] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSortBy('businessName');
                setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
              }}
            >
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              Sort: {sortBy} ({sortDir})
            </Button>

            <div className="relative">
              <Button
                variant="secondary"
                size="sm"
                aria-expanded={showColMenu}
                onClick={() => setShowColMenu((v) => !v)}
              >
                <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                Columns
              </Button>
              {showColMenu && (
                <div className="absolute left-0 z-20 mt-1 w-48 space-y-1.5 rounded-xl border border-[#E3E0F4] bg-white p-3 text-xs shadow-lg">
                  {Object.entries(visibleCols).map(([key, checked]) => (
                    <label key={key} className="flex cursor-pointer items-center gap-2 text-[#1B1B24]">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setVisibleCols((prev) => ({
                            ...prev,
                            [key]: !prev[key as keyof typeof prev],
                          }))
                        }
                      />
                      <span className="capitalize">{key}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          {selectedIds.size > 0 && canWrite && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#3525CD]">
                {selectedIds.size} selected
              </span>
              <Button
                variant="secondary"
                size="sm"
                loading={bulkBusy}
                onClick={handleBulkValidate}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Validate emails
              </Button>
              <Button
                variant="secondary"
                size="sm"
                loading={bulkBusy}
                onClick={() => void handleBulkDeepEnrich()}
              >
                Deep Enrich Selected
              </Button>
              <Button
                variant="secondary"
                size="sm"
                loading={bulkBusy}
                onClick={() => void handleBulkStatus('QUALIFIED')}
              >
                Mark qualified
              </Button>
              {canDelete && (
                <Button
                  variant="danger"
                  size="sm"
                  loading={bulkBusy}
                  onClick={() => setConfirmDeleteOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </Button>
              )}
            </div>
          )}
        </div>
      </section>

      {errorMsg && (
        <ErrorState message={errorMsg} requestId={requestId} onRetry={() => void loadLeads()} />
      )}

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : leads.length === 0 ? (
        <EmptyState
          title="No leads match these filters"
          description="Try clearing filters, running an area search, or uploading a CSV/Excel sheet."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E3E0F4] bg-white shadow-xs">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead className="border-b border-[#E3E0F4] bg-[#F5F2FF] text-[#464555]">
              <tr>
                {canWrite && (
                  <th className="w-10 px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all leads on this page"
                      checked={leads.length > 0 && selectedIds.size === leads.length}
                      onChange={toggleSelectAll}
                    />
                  </th>
                )}
                <th className="px-4 py-3 font-semibold">Business</th>
                {visibleCols.contact && <th className="px-4 py-3 font-semibold">Email &amp; phone</th>}
                {visibleCols.emailStatus && <th className="px-4 py-3 font-semibold">Email check</th>}
                {visibleCols.websiteClass && <th className="px-4 py-3 font-semibold">Website class</th>}
                {visibleCols.location && <th className="px-4 py-3 font-semibold">Location</th>}
                {visibleCols.source && <th className="px-4 py-3 font-semibold">Source</th>}
                <th className="px-4 py-3 text-right font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E0F4]">
              {leads.map((lead) => {
                const safeSite = safeExternalHref(lead.website);
                const displayEmail = canSeeUnmaskedEmail
                  ? lead.businessEmail || '—'
                  : maskEmailForViewer(lead.businessEmail);

                return (
                  <tr key={lead.id} className="hover:bg-[#F5F2FF]/50">
                    {canWrite && (
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${lead.businessName}`}
                          checked={selectedIds.has(lead.id)}
                          onChange={() => toggleRow(lead.id)}
                        />
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <Link
                        href={`/leads/${lead.id}`}
                        className="font-semibold text-[#1B1B24] hover:text-[#3525CD] hover:underline"
                      >
                        {lead.businessName}
                      </Link>
                      <p className="mt-0.5 text-[11px] text-[#464555]">
                        {lead.businessCategory ?? 'Uncategorized'} · {lead.status ?? 'NEW'}
                      </p>
                    </td>

                    {visibleCols.contact && (
                      <td className="px-4 py-3">
                        <p className="font-mono text-[#1B1B24]">{displayEmail}</p>
                        {lead.businessPhone && (
                          <a
                            href={`tel:${lead.businessPhone.replace(/[^+\d]/g, '')}`}
                            className="mt-0.5 inline-block text-[11px] text-[#464555] hover:text-[#3525CD]"
                          >
                            {lead.businessPhone}
                          </a>
                        )}
                      </td>
                    )}

                    {visibleCols.emailStatus && (
                      <td className="px-4 py-3">
                        <EmailStatusBadge
                          status={lead.emailStatus}
                          reasonCode={lead.emailReasonCode}
                          suggestion={lead.emailSuggestion}
                          hasEmail={Boolean(lead.businessEmail)}
                        />
                      </td>
                    )}

                    {visibleCols.websiteClass && (
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          <StatusChip
                            tone={
                              lead.websiteClass === 'FUNCTIONAL'
                                ? 'success'
                                : lead.websiteClass === 'BROKEN'
                                  ? 'danger'
                                  : lead.websiteClass === 'OUTDATED'
                                    ? 'warning'
                                    : 'info'
                            }
                            label={WEBSITE_CLASS_LABELS[lead.websiteClass]}
                          />
                          {safeSite && (
                            <a
                              href={safeSite}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-[#3525CD] hover:underline"
                            >
                              Visit site <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </td>
                    )}

                    {visibleCols.location && (
                      <td className="px-4 py-3 text-[#464555]">
                        {[lead.city, lead.country].filter(Boolean).join(', ') || '—'}
                      </td>
                    )}

                    {visibleCols.source && (
                      <td className="px-4 py-3 font-mono text-[11px] text-[#464555]">
                        {lead.sourceType ?? '—'}
                      </td>
                    )}

                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/leads/${lead.id}`}
                        className="inline-flex min-h-[36px] items-center rounded-lg border border-[#E3E0F4] bg-white px-3 py-1 text-xs font-medium text-[#1B1B24] hover:border-[#3525CD] hover:text-[#3525CD]"
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E0F4] px-4 py-3 text-xs text-[#464555]">
            <span>
              Page {page} of {totalPages} ({total.toLocaleString()} total)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={`Delete ${selectedIds.size} selected leads?`}
        description="Deleted leads are removed from active outreach views. Persistent suppression entries remain protected."
        confirmLabel="Delete leads"
        variant="danger"
        loading={bulkBusy}
        onConfirm={handleConfirmBulkDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />

      {addModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-lead-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#120F28]/60 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleCreateLead}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-[#E3E0F4] bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="add-lead-modal-title" className="font-headline text-lg font-semibold text-[#1B1B24]">
                Add Lead Manually
              </h2>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="text-xs font-medium text-[#464555] hover:text-[#1B1B24]"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#1B1B24]">
                  Business Name *
                </label>
                <input
                  required
                  type="text"
                  value={newLead.businessName}
                  onChange={(e) => setNewLead((p) => ({ ...p, businessName: e.target.value }))}
                  placeholder="e.g. Sylhet Dental Care"
                  className="w-full rounded-lg border border-[#E3E0F4] px-3 py-2 text-xs text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#1B1B24]">Email</label>
                <input
                  type="email"
                  value={newLead.businessEmail}
                  onChange={(e) => setNewLead((p) => ({ ...p, businessEmail: e.target.value }))}
                  placeholder="contact@example.com"
                  className="w-full rounded-lg border border-[#E3E0F4] px-3 py-2 text-xs text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#1B1B24]">Phone</label>
                <input
                  type="text"
                  value={newLead.businessPhone}
                  onChange={(e) => setNewLead((p) => ({ ...p, businessPhone: e.target.value }))}
                  placeholder="+88017..."
                  className="w-full rounded-lg border border-[#E3E0F4] px-3 py-2 text-xs text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#1B1B24]">Website</label>
                <input
                  type="text"
                  value={newLead.website}
                  onChange={(e) => setNewLead((p) => ({ ...p, website: e.target.value }))}
                  placeholder="https://example.com"
                  className="w-full rounded-lg border border-[#E3E0F4] px-3 py-2 text-xs text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#1B1B24]">Category</label>
                <input
                  type="text"
                  value={newLead.businessCategory}
                  onChange={(e) => setNewLead((p) => ({ ...p, businessCategory: e.target.value }))}
                  placeholder="e.g. Restaurant, Clinic"
                  className="w-full rounded-lg border border-[#E3E0F4] px-3 py-2 text-xs text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#1B1B24]">Location / City</label>
                <input
                  type="text"
                  value={newLead.city}
                  onChange={(e) => setNewLead((p) => ({ ...p, city: e.target.value }))}
                  placeholder="e.g. Dhaka, Sylhet"
                  className="w-full rounded-lg border border-[#E3E0F4] px-3 py-2 text-xs text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setAddModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={creatingLead}>
                Save Lead
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
