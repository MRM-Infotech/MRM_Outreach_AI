'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Clock,
  Download,
  FileSpreadsheet,
  Filter,
  RefreshCw,
  Table2,
} from 'lucide-react';
import {
  exportJobsListSchema,
  leadsListResponseSchema,
  templatesListSchema,
  type ExportJobRecord,
  type LeadRecord,
  type TemplateRecord,
} from '@/contracts';
import { apiRequest, downloadAuthenticatedBlob } from '@/lib/api-client';
import { useCan } from '@/lib/auth-context';
import { SUPPORTED_FIELDS } from '@/lib/templateFields';
import { Button } from '@/components/ui/button';
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
  StatusChip,
} from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';
import { ProExportPanel } from '@/components/leads/ProExportPanel';
import { RiskyEmailConfirmDialog } from '@/components/leads/RiskyEmailConfirmDialog';

const DEFAULT_SELECTED_COLUMNS = [
  'businessName',
  'businessCategory',
  'email',
  'emailStatus',
  'phone',
  'website',
  'city',
];

function getLeadCellValue(lead: LeadRecord, fieldKey: string): string {
  switch (fieldKey) {
    case 'businessName':
      return lead.businessName;
    case 'businessCategory':
      return lead.businessCategory ?? '—';
    case 'email':
      return lead.businessEmail ?? '—';
    case 'emailStatus':
      return lead.emailStatus ?? 'UNKNOWN';
    case 'emailReasonCode':
      return lead.emailReasonCode ?? '—';
    case 'emailSource':
      return lead.emailSource ?? '—';
    case 'phone':
      return lead.businessPhone ?? '—';
    case 'website':
      return lead.website ?? '—';
    case 'facebookUrl':
      return lead.facebookUrl ?? '—';
    case 'address':
      return lead.address ?? '—';
    case 'city':
      return lead.city ?? '—';
    case 'country':
      return lead.country ?? '—';
    case 'status':
      return lead.status ?? 'NEW';
    case 'sourceType':
      return lead.sourceType ?? '—';
    default:
      return '—';
  }
}

export default function ExportsPage() {
  const canExport = useCan('exports:manage');
  const toast = useToast();

  // Filters
  const [emailFilter, setEmailFilter] = useState<'VALID' | 'ALL' | 'RISKY' | 'UNKNOWN'>('VALID');
  const [websiteClassFilter, setWebsiteClassFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [includeRiskyConfirmed, setIncludeRiskyConfirmed] = useState(false);
  const [riskyDialogOpen, setRiskyDialogOpen] = useState(false);

  // Column mode: custom vs saved template
  const [mode, setMode] = useState<'custom' | 'template'>('custom');
  const [selectedColumns, setSelectedColumns] = useState<string[]>(DEFAULT_SELECTED_COLUMNS);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');

  // Live Preview
  const [previewRows, setPreviewRows] = useState<LeadRecord[]>([]);
  const [previewTotal, setPreviewTotal] = useState<number>(0);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);

  // Export jobs & history
  const [jobs, setJobs] = useState<ExportJobRecord[]>([]);
  const [jobsLoading, setJobsLoading] = useState<boolean>(true);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [jobsRequestId, setJobsRequestId] = useState<string | null>(null);
  const [creating, setCreating] = useState<boolean>(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [expiredNotice, setExpiredNotice] = useState<string | null>(null);
  const [snapshotMs, setSnapshotMs] = useState<number>(0);

  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollAttemptRef = useRef<number>(0);

  const loadJobs = useCallback(async (silent = false) => {
    if (!silent) setJobsLoading(true);
    setJobsError(null);
    const res = await apiRequest('/exports', {
      method: 'GET',
      schema: exportJobsListSchema,
    });
    if (res.ok && res.data) {
      setJobs(res.data);
      setSnapshotMs(Date.now());
    } else {
      setJobsError(res.error);
      setJobsRequestId(res.requestId);
    }
    if (!silent) setJobsLoading(false);
  }, []);

  const loadTemplates = useCallback(async () => {
    const res = await apiRequest('/templates', {
      method: 'GET',
      schema: templatesListSchema,
    });
    if (res.ok && res.data) {
      setTemplates(res.data);
      if (res.data.length > 0 && !selectedTemplateId) {
        setSelectedTemplateId(res.data[0].id);
      }
    }
  }, [selectedTemplateId]);

  const loadPreview = useCallback(async () => {
    setPreviewLoading(true);
    const params = new URLSearchParams({ page: '1', limit: '5' });
    if (emailFilter === 'VALID' || emailFilter === 'RISKY' || emailFilter === 'UNKNOWN') {
      params.set('emailStatus', emailFilter);
    }
    if (websiteClassFilter) params.set('websiteClass', websiteClassFilter);
    if (statusFilter) params.set('status', statusFilter);

    const res = await apiRequest(`/leads?${params.toString()}`, {
      method: 'GET',
      schema: leadsListResponseSchema,
    });
    if (res.ok && res.data) {
      setPreviewRows(res.data.data);
      setPreviewTotal(res.data.meta.total);
    }
    setPreviewLoading(false);
  }, [emailFilter, websiteClassFilter, statusFilter]);

  useEffect(() => {
    if (!canExport) {
      setJobsLoading(false);
      return;
    }
    void loadJobs();
    void loadTemplates();
  }, [canExport, loadJobs, loadTemplates]);

  useEffect(() => {
    if (!canExport) return;
    void loadPreview();
  }, [canExport, loadPreview]);

  // Exponential backoff polling while any export job is QUEUED or PROCESSING (stops cleanly on unmount/pagehide)
  useEffect(() => {
    const hasPending = jobs.some((j) => j.status === 'QUEUED' || j.status === 'PROCESSING');
    if (!hasPending || !canExport) {
      pollAttemptRef.current = 0;
      return;
    }

    let cancelled = false;
    const stopPolling = () => {
      cancelled = true;
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
    window.addEventListener('pagehide', stopPolling);
    window.addEventListener('beforeunload', stopPolling);

    const delayMs = Math.min(2000 * Math.pow(2, pollAttemptRef.current), 15000);
    pollTimerRef.current = setTimeout(async () => {
      if (cancelled || document.visibilityState === 'hidden') return;
      pollAttemptRef.current += 1;
      await loadJobs(true);
    }, delayMs);

    return () => {
      stopPolling();
      window.removeEventListener('pagehide', stopPolling);
      window.removeEventListener('beforeunload', stopPolling);
    };
  }, [jobs, canExport, loadJobs]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? null,
    [templates, selectedTemplateId],
  );

  const previewColumns = useMemo(() => {
    if (mode === 'template' && activeTemplate) {
      return activeTemplate.headers.map((header) => ({
        header,
        fieldKey: activeTemplate.columnMapping[header] ?? null,
      }));
    }
    return selectedColumns.map((key) => {
      const def = SUPPORTED_FIELDS.find((f) => f.key === key);
      return { header: def?.label ?? key, fieldKey: key };
    });
  }, [mode, activeTemplate, selectedColumns]);

  if (!canExport) {
    return (
      <ForbiddenState message="Exporting lead spreadsheets requires Manager or Admin permissions." />
    );
  }

  const toggleColumn = (key: string) => {
    setSelectedColumns((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  const moveColumn = (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= selectedColumns.length) return;
    setSelectedColumns((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(next, 0, moved);
      return copy;
    });
  };

  const mayIncludeRisky = emailFilter === 'ALL' || emailFilter === 'RISKY';

  const executeCreateExport = async () => {
    if (creating) return;
    if (mode === 'custom' && selectedColumns.length === 0) {
      toast.error('Select at least one column before creating an export.');
      return;
    }
    if (mode === 'template' && !selectedTemplateId) {
      toast.error('Select a saved template or switch to Custom Columns.');
      return;
    }

    setCreating(true);
    setExpiredNotice(null);
    const body: Record<string, unknown> = {
      filters: {
        emailStatus: emailFilter === 'ALL' ? undefined : emailFilter,
        websiteClass: websiteClassFilter || undefined,
        status: statusFilter || undefined,
        includeRisky: mayIncludeRisky,
      },
    };
    if (mode === 'template') {
      body.templateId = selectedTemplateId;
    } else {
      body.selectedColumns = selectedColumns;
    }

    const res = await apiRequest('/exports', {
      method: 'POST',
      body,
    });
    setCreating(false);
    setRiskyDialogOpen(false);

    if (res.ok) {
      toast.success('Excel export job created.');
      pollAttemptRef.current = 0;
      await loadJobs(true);
    } else {
      toast.error(res.error ?? 'Could not create export job.');
    }
  };

  const handleRequestCreate = () => {
    if (mayIncludeRisky && !includeRiskyConfirmed) {
      setRiskyDialogOpen(true);
      return;
    }
    void executeCreateExport();
  };

  const handleDownload = async (job: ExportJobRecord) => {
    if (downloadingId) return;
    setDownloadingId(job.id);
    setExpiredNotice(null);

    const res = await downloadAuthenticatedBlob(
      `/exports/${encodeURIComponent(job.id)}/download`,
      `mrm-export-${job.id}.xlsx`,
    );
    setDownloadingId(null);

    if (res.ok) {
      toast.success('Excel file downloaded.');
    } else if (res.status === 410) {
      setExpiredNotice(
        `Export "${job.templateName ?? job.id}" has expired (410 Gone). Generate a fresh export above.`,
      );
      toast.error('That export download link has expired.');
    } else {
      toast.error(res.error ?? 'Download failed.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            Excel Export Builder
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Filter leads, pick custom columns or a saved template, preview matching rows, and download authenticated XLSX files.
          </p>
        </div>
        <Link
          href="/templates"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E3E0F4] bg-white px-3.5 py-2 text-xs font-medium text-[#1B1B24] hover:bg-[#F5F2FF] sm:min-h-[36px]"
        >
          <FileSpreadsheet className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
          Edit Templates
        </Link>
      </div>

      <ProExportPanel />

      {/* Builder Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Filters */}
        <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
            <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">1. Lead Filters</h2>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="exp-email-filter" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Email Verification Status
              </label>
              <select
                id="exp-email-filter"
                value={emailFilter}
                onChange={(e) => {
                  setEmailFilter(e.target.value as 'VALID' | 'ALL' | 'RISKY' | 'UNKNOWN');
                  setIncludeRiskyConfirmed(false);
                }}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              >
                <option value="VALID">Valid emails only (Recommended)</option>
                <option value="ALL">All leads (includes Risky &amp; Unknown)</option>
                <option value="RISKY">Risky emails only</option>
                <option value="UNKNOWN">Unknown emails only</option>
              </select>
            </div>

            <div>
              <label htmlFor="exp-website-filter" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Website Classification
              </label>
              <select
                id="exp-website-filter"
                value={websiteClassFilter}
                onChange={(e) => setWebsiteClassFilter(e.target.value)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              >
                <option value="">All website classes</option>
                <option value="NO_WEBSITE">No Website</option>
                <option value="SOCIAL_ONLY">Social Only</option>
                <option value="BROKEN">Broken Website</option>
                <option value="OUTDATED">Outdated Website</option>
                <option value="FUNCTIONAL">Functional Website</option>
              </select>
            </div>

            <div>
              <label htmlFor="exp-status-filter" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Lead Pipeline Status
              </label>
              <select
                id="exp-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              >
                <option value="">All statuses</option>
                <option value="NEW">NEW</option>
                <option value="QUALIFIED">QUALIFIED</option>
                <option value="ANALYZED">ANALYZED</option>
                <option value="CONTACTED">CONTACTED</option>
              </select>
            </div>

            {mayIncludeRisky && (
              <div className="rounded-lg border border-[#78350F]/30 bg-[#FEF3C7] p-3 text-xs text-[#78350F]">
                Including risky email addresses requires explicit confirmation before generating the export.
              </div>
            )}
          </div>
        </section>

        {/* Columns or Template Picker */}
        <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
              2. Columns or Template
            </h2>
            <div className="inline-flex rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-0.5">
              <button
                type="button"
                onClick={() => setMode('custom')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  mode === 'custom'
                    ? 'bg-[#3525CD] text-white'
                    : 'text-[#464555] hover:text-[#1B1B24]'
                }`}
              >
                Custom Columns
              </button>
              <button
                type="button"
                onClick={() => setMode('template')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  mode === 'template'
                    ? 'bg-[#3525CD] text-white'
                    : 'text-[#464555] hover:text-[#1B1B24]'
                }`}
              >
                Saved Template
              </button>
            </div>
          </div>

          {mode === 'template' ? (
            <div className="space-y-3">
              <label htmlFor="exp-template-select" className="block text-xs font-medium text-[#1B1B24]">
                Select Saved Template
              </label>
              <select
                id="exp-template-select"
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              >
                {templates.length === 0 ? (
                  <option value="">No templates saved yet</option>
                ) : (
                  templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name} ({tpl.headers.length} columns)
                    </option>
                  ))
                )}
              </select>
              {activeTemplate && (
                <p className="text-xs text-[#464555]">
                  Headers: {activeTemplate.headers.join(', ')}
                </p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="mb-2 text-xs font-medium text-[#464555]">Available Fields</p>
                <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-2.5">
                  {SUPPORTED_FIELDS.map((field) => (
                    <label
                      key={field.key}
                      className="flex cursor-pointer items-center gap-2 text-xs text-[#1B1B24]"
                    >
                      <input
                        type="checkbox"
                        checked={selectedColumns.includes(field.key)}
                        onChange={() => toggleColumn(field.key)}
                        className="h-3.5 w-3.5 rounded border-[#E3E0F4] text-[#3525CD]"
                      />
                      <span>{field.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-medium text-[#464555]">
                  Selected Order ({selectedColumns.length})
                </p>
                <div className="max-h-48 divide-y divide-[#E3E0F4] overflow-y-auto rounded-lg border border-[#E3E0F4] bg-white">
                  {selectedColumns.map((col, idx) => {
                    const label = SUPPORTED_FIELDS.find((f) => f.key === col)?.label ?? col;
                    return (
                      <div key={col} className="flex items-center justify-between px-2.5 py-1.5 text-xs">
                        <span className="truncate text-[#1B1B24]">
                          <span className="mr-1.5 font-mono text-[#464555]">{idx + 1}.</span>
                          {label}
                        </span>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveColumn(idx, -1)}
                            aria-label={`Move ${label} up`}
                            className="rounded p-1 text-[#464555] hover:bg-[#F5F2FF] disabled:opacity-30"
                          >
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === selectedColumns.length - 1}
                            onClick={() => moveColumn(idx, 1)}
                            aria-label={`Move ${label} down`}
                            className="rounded p-1 text-[#464555] hover:bg-[#F5F2FF] disabled:opacity-30"
                          >
                            <ArrowDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Live Preview & Create Action */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Table2 className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
            <div>
              <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
                3. Live Export Preview
              </h2>
              <p className="text-xs text-[#464555]">
                Matching leads:{' '}
                <strong className="font-mono text-[#1B1B24]">
                  {previewLoading ? '...' : previewTotal}
                </strong>{' '}
                (showing first {previewRows.length} rows)
              </p>
            </div>
          </div>

          <Button
            variant="primary"
            loading={creating}
            loadingText="Generating..."
            disabled={previewColumns.length === 0}
            onClick={handleRequestCreate}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Create Excel Export (.xlsx)
          </Button>
        </div>

        {previewRows.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#E3E0F4] bg-[#F8F7FC] p-4 text-xs text-[#464555]">
            No leads match the current filters. Adjust filters above to preview export rows.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
            <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
              <thead className="bg-[#F8F7FC] text-[#1B1B24]">
                <tr>
                  {previewColumns.map((col, idx) => (
                    <th key={`${col.header}-${idx}`} scope="col" className="whitespace-nowrap px-3 py-2 font-semibold">
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0F4] bg-white">
                {previewRows.map((lead) => (
                  <tr key={lead.id}>
                    {previewColumns.map((col, idx) => (
                      <td key={`${lead.id}-${idx}`} className="whitespace-nowrap px-3 py-2 text-[#464555]">
                        {col.fieldKey ? getLeadCellValue(lead, col.fieldKey) : '(blank)'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Expired Download Notice */}
      {expiredNotice && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#BA1A1A]/30 bg-[#FFDAD6] px-4 py-3 text-xs text-[#93000A]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{expiredNotice}</span>
        </div>
      )}

      {/* Export History */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">Export History</h2>
            <p className="text-xs text-[#464555]">
              Downloads use your authenticated session (never unauthenticated URLs). Links expire automatically.
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => loadJobs(false)}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {jobsLoading ? (
          <LoadingSkeleton rows={3} />
        ) : jobsError ? (
          <ErrorState message={jobsError} requestId={jobsRequestId} onRetry={() => loadJobs(false)} />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="No exports generated yet"
            description="Configure your columns and filters above, then click Create Excel Export."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
            <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
              <thead className="bg-[#F8F7FC] text-[#464555]">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Export</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Status</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Rows</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Created</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Expires</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0F4] bg-white">
                {jobs.map((job) => {
                  const isExpired = Boolean(
                    snapshotMs > 0 &&
                      job.downloadExpiresAt &&
                      new Date(job.downloadExpiresAt).getTime() < snapshotMs,
                  );
                  return (
                    <tr key={job.id}>
                      <td className="px-3.5 py-2.5">
                        <p className="font-medium text-[#1B1B24]">{job.templateName ?? 'Custom Export'}</p>
                        <p className="font-mono text-[11px] text-[#464555]">{job.id}</p>
                        {job.errorMessage && (
                          <p className="mt-0.5 text-[11px] text-[#93000A]">{job.errorMessage}</p>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <StatusChip
                          tone={
                            job.status === 'COMPLETED'
                              ? 'success'
                              : job.status === 'FAILED'
                                ? 'danger'
                                : 'info'
                          }
                          label={job.status}
                        />
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-[#1B1B24]">{job.rowCount}</td>
                      <td className="px-3.5 py-2.5 text-[#464555]">
                        {job.createdAt ? new Date(job.createdAt).toLocaleString() : '—'}
                      </td>
                      <td className="px-3.5 py-2.5">
                        {job.downloadExpiresAt ? (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              isExpired ? 'font-medium text-[#93000A]' : 'text-[#464555]'
                            }`}
                          >
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {isExpired
                              ? 'Expired'
                              : new Date(job.downloadExpiresAt).toLocaleString()}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-3.5 py-2.5">
                        {job.status === 'COMPLETED' ? (
                          <Button
                            variant={isExpired ? 'secondary' : 'primary'}
                            size="sm"
                            loading={downloadingId === job.id}
                            loadingText="Downloading..."
                            onClick={() => handleDownload(job)}
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            {isExpired ? 'Try Download' : 'Download XLSX'}
                          </Button>
                        ) : (
                          <span className="text-[#464555]">
                            {job.status === 'FAILED' ? 'Unavailable' : 'In progress...'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <RiskyEmailConfirmDialog
        open={riskyDialogOpen}
        context="export"
        loading={creating}
        onConfirm={() => {
          setIncludeRiskyConfirmed(true);
          void executeCreateExport();
        }}
        onCancel={() => setRiskyDialogOpen(false)}
      />
    </div>
  );
}
