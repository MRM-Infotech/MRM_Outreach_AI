'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import {
  importRunSchema,
  templatesListSchema,
  type ImportRunRecord,
  type TemplateRecord,
} from '@/contracts';
import { apiRequest, downloadAuthenticatedBlob } from '@/lib/api-client';
import { useCan } from '@/lib/auth-context';
import { autoMapHeader, SUPPORTED_FIELDS } from '@/lib/templateFields';
import { Button } from '@/components/ui/button';
import {
  EmptyState,
  ForbiddenState,
  NotAvailableState,
  StatusChip,
} from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';

const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB client convenience guard (backend enforces limits)

const previewRowSchema = z.object({
  rowNumber: z.number().default(1),
  businessName: z.string().nullable().optional().default(null),
  email: z.string().nullable().optional().default(null),
  phone: z.string().nullable().optional().default(null),
  website: z.string().nullable().optional().default(null),
  city: z.string().nullable().optional().default(null),
  status: z.enum(['VALID', 'DUPLICATE', 'REJECTED']).optional().default('VALID'),
  reason: z.string().nullable().optional().default(null),
});

const importPreviewResponseSchema = z.object({
  headers: z.array(z.string()).default([]),
  totalRows: z.number().default(0),
  validRows: z.number().default(0),
  duplicateRows: z.number().default(0),
  rejectedRows: z.number().default(0),
  previewRows: z.array(previewRowSchema).default([]),
});

type ImportPreviewResponse = z.infer<typeof importPreviewResponseSchema>;

const importCommitResponseSchema = z.object({
  importId: z.string().optional(),
  imported: z.number().default(0),
  updated: z.number().default(0),
  skipped: z.number().default(0),
});

const importsListResponseSchema = z.union([
  z.array(importRunSchema),
  z.object({ imports: z.array(importRunSchema).default([]) }).transform((v) => v.imports),
  z.object({ data: z.array(importRunSchema).default([]) }).transform((v) => v.data),
]);

export function ImportWizard() {
  const canImport = useCan('imports:manage');
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [previewing, setPreviewing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [commitResult, setCommitResult] = useState<z.infer<typeof importCommitResponseSchema> | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [history, setHistory] = useState<ImportRunRecord[]>([]);
  const [historyMissing, setHistoryMissing] = useState(false);
  const [reportMissing, setReportMissing] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadMetadata = useCallback(async () => {
    const [tplRes, histRes] = await Promise.all([
      apiRequest('/templates', { method: 'GET', schema: templatesListSchema }),
      apiRequest('/imports', { method: 'GET', schema: importsListResponseSchema, maxGetRetries: 0 }),
    ]);

    if (tplRes.ok && tplRes.data) setTemplates(tplRes.data);
    if (histRes.ok && histRes.data) {
      setHistory(histRes.data);
      setHistoryMissing(false);
    } else if (histRes.status === 404 || histRes.status === 501) {
      setHistoryMissing(true);
    }
  }, []);

  useEffect(() => {
    if (canImport) {
      void loadMetadata();
    }
  }, [canImport, loadMetadata]);

  if (!canImport) {
    return (
      <ForbiddenState message="Importing CSV or Excel lead lists requires Manager or Admin permissions." />
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    setPreview(null);
    setCommitResult(null);
    setUploadProgress(0);

    const file = e.target.files?.[0];
    if (!file) return;

    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx')) {
      setFileError('Only .csv and .xlsx files are supported (server verifies file headers too).');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMPORT_BYTES) {
      setFileError('File exceeds the 5 MB client limit. Split larger spreadsheets into smaller batches.');
      e.target.value = '';
      return;
    }

    setSelectedFile(file);
  };

  const handlePreview = async () => {
    if (!selectedFile || previewing) return;
    setFileError(null);
    setPreviewing(true);
    setUploadProgress(25);

    const formData = new FormData();
    formData.append('file', selectedFile);
    if (selectedTemplateId) formData.append('templateId', selectedTemplateId);

    setUploadProgress(60);
    const res = await apiRequest('/leads/import/preview', {
      method: 'POST',
      body: formData,
      schema: importPreviewResponseSchema,
    });
    setUploadProgress(100);
    setPreviewing(false);

    if (res.ok && res.data) {
      setPreview(res.data);
      const selectedTpl = templates.find((t) => t.id === selectedTemplateId);
      const initialMap: Record<string, string> = {};
      for (const header of res.data.headers) {
        const mappedFromTpl = selectedTpl?.columnMapping?.[header];
        initialMap[header] = mappedFromTpl ?? autoMapHeader(header) ?? '';
      }
      setColumnMapping(initialMap);
      toast.success(`Validated ${res.data.totalRows} rows. Review mapping and preview below.`);
    } else {
      setFileError(res.error ?? 'Could not preview uploaded spreadsheet.');
      setUploadProgress(0);
    }
  };

  const handleCommit = async () => {
    if (!selectedFile || !preview || committing) return;
    setCommitting(true);
    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('columnMapping', JSON.stringify(columnMapping));
    if (selectedTemplateId) formData.append('templateId', selectedTemplateId);

    const res = await apiRequest('/leads/import/commit', {
      method: 'POST',
      body: formData,
      schema: importCommitResponseSchema,
    });
    setCommitting(false);

    if (res.ok && res.data) {
      setCommitResult(res.data);
      toast.success(`Imported ${res.data.imported} leads successfully.`);
      await loadMetadata();
    } else {
      setFileError(res.error ?? 'Failed to commit imported leads.');
    }
  };

  const handleDownloadRejected = async (importId: string) => {
    if (downloadingId) return;
    setDownloadingId(importId);
    setReportMissing(false);
    const res = await downloadAuthenticatedBlob(
      `/imports/${encodeURIComponent(importId)}/rejected-report`,
      `rejected-rows-${importId}.csv`,
    );
    setDownloadingId(null);

    if (res.ok) {
      toast.success('Rejected-rows report downloaded.');
    } else if (res.status === 404 || res.status === 501) {
      setReportMissing(true);
    } else {
      toast.error(res.error ?? 'Could not download rejected-rows report.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            Import Leads Wizard
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Upload a CSV or Excel (.xlsx) sheet, review column mappings and the first 20 rows, then commit verified leads.
          </p>
        </div>
        <Link
          href="/templates"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E3E0F4] bg-white px-3.5 py-2 text-xs font-medium text-[#1B1B24] hover:bg-[#F5F2FF] sm:min-h-[36px]"
        >
          <FileSpreadsheet className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
          Manage Templates
        </Link>
      </div>

      {/* Step 1: Upload & Template Choice */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
            1. Select Spreadsheet &amp; Optional Template
          </h2>
          <span className="text-xs text-[#464555]">Accepted: .csv, .xlsx (max 5 MB)</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-6">
            <label htmlFor="import-file-input" className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Lead File
            </label>
            <input
              ref={fileInputRef}
              id="import-file-input"
              type="file"
              accept=".csv,.xlsx"
              onChange={handleFileChange}
              className="block w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3 py-2 text-xs text-[#1B1B24] file:mr-3 file:rounded-md file:border-0 file:bg-[#3525CD] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-[#2B1EB0]"
            />
            {selectedFile && (
              <p className="mt-1.5 text-xs text-[#464555]">
                Selected: <span className="font-medium text-[#1B1B24]">{selectedFile.name}</span> (
                {(selectedFile.size / 1024).toFixed(1)} KB)
              </p>
            )}
          </div>

          <div className="md:col-span-4">
            <label htmlFor="import-template-select" className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Saved Column Template (Optional)
            </label>
            <select
              id="import-template-select"
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
            >
              <option value="">Auto-detect headers</option>
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name} ({tpl.headers.length} cols)
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end md:col-span-2">
            <Button
              variant="primary"
              className="w-full"
              disabled={!selectedFile}
              loading={previewing}
              loadingText="Uploading..."
              onClick={handlePreview}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Preview
            </Button>
          </div>
        </div>

        {uploadProgress > 0 && uploadProgress < 100 && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-[#464555]">
              <span>Uploading and validating rows...</span>
              <span className="font-mono">{uploadProgress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE6F4]">
              <div
                className="h-full rounded-full bg-[#3525CD] transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {fileError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[#BA1A1A]/30 bg-[#FFDAD6] px-3.5 py-2.5 text-xs text-[#93000A]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{fileError}</span>
          </div>
        )}
      </section>

      {/* Step 2: Column Mapping & 20-Row Preview */}
      {preview && (
        <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
                2. Column Mapping &amp; Validation Preview (First {preview.previewRows.length} Rows)
              </h2>
              <p className="text-xs text-[#464555]">
                Confirm how spreadsheet columns map to workspace fields before committing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip tone="info" label={`${preview.totalRows} Total`} />
              <StatusChip tone="success" label={`${preview.validRows} Valid`} />
              <StatusChip tone="warning" label={`${preview.duplicateRows} Duplicates`} />
              <StatusChip tone="danger" label={`${preview.rejectedRows} Rejected`} />
            </div>
          </div>

          {/* Mapping Grid */}
          {preview.headers.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {preview.headers.map((header) => (
                <div key={header} className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3">
                  <label
                    htmlFor={`map-${header}`}
                    className="mb-1 block text-xs font-semibold text-[#1B1B24]"
                  >
                    {header}
                  </label>
                  <select
                    id={`map-${header}`}
                    value={columnMapping[header] ?? ''}
                    onChange={(e) =>
                      setColumnMapping((prev) => ({ ...prev, [header]: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#E3E0F4] bg-white px-2.5 py-1.5 text-xs text-[#1B1B24]"
                  >
                    <option value="">Ignore / Unsupported column</option>
                    {SUPPORTED_FIELDS.map((field) => (
                      <option key={field.key} value={field.key}>
                        {field.label} ({field.group})
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {/* 20-Row Preview Table */}
          <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
            <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
              <thead className="bg-[#F8F7FC] text-[#464555]">
                <tr>
                  <th scope="col" className="px-3 py-2.5 font-medium">Row</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Business Name</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Email</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Phone</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">City</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Validation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0F4] bg-white">
                {preview.previewRows.slice(0, 20).map((row) => (
                  <tr key={row.rowNumber}>
                    <td className="px-3 py-2 font-mono text-[#464555]">{row.rowNumber}</td>
                    <td className="px-3 py-2 font-medium text-[#1B1B24]">{row.businessName ?? '—'}</td>
                    <td className="px-3 py-2 font-mono text-[#464555]">{row.email ?? '—'}</td>
                    <td className="px-3 py-2 font-mono text-[#464555]">{row.phone ?? '—'}</td>
                    <td className="px-3 py-2 text-[#464555]">{row.city ?? '—'}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusChip
                          tone={
                            row.status === 'VALID'
                              ? 'success'
                              : row.status === 'DUPLICATE'
                                ? 'warning'
                                : 'danger'
                          }
                          label={row.status}
                        />
                        {row.reason && <span className="text-[11px] text-[#93000A]">{row.reason}</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              variant="secondary"
              disabled={committing}
              onClick={() => {
                setPreview(null);
                setCommitResult(null);
              }}
            >
              Reset
            </Button>
            <Button
              variant="primary"
              loading={committing}
              loadingText="Importing..."
              onClick={handleCommit}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Commit {preview.validRows} Valid Leads
            </Button>
          </div>
        </section>
      )}

      {/* Step 3: Commit Result */}
      {commitResult && (
        <section
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-[#15803D]/30 bg-[#DCFCE7] p-4 text-xs text-[#14532D] sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <p className="font-semibold">
              Import finished: {commitResult.imported} imported, {commitResult.updated} updated,{' '}
              {commitResult.skipped} skipped.
            </p>
            <p>You can inspect newly imported rows in the Leads Directory or download any rejected rows.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {commitResult.importId && (
              <Button
                variant="secondary"
                size="sm"
                loading={downloadingId === commitResult.importId}
                loadingText="Downloading..."
                onClick={() => handleDownloadRejected(commitResult.importId!)}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Rejected Rows Report
              </Button>
            )}
            <Link
              href="/leads"
              className="inline-flex min-h-[34px] items-center rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0F3F22]"
            >
              View Leads
            </Link>
          </div>
        </section>
      )}

      {reportMissing && (
        <NotAvailableState
          feature="Rejected-rows CSV download"
          endpoint="GET /api/imports/:id/rejected-report"
          gapId="GAP-F3-02"
        />
      )}

      {/* Past Import History */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
        <div>
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">Import History</h2>
          <p className="text-xs text-[#464555]">Recent CSV and Excel ingestion runs in this workspace.</p>
        </div>

        {historyMissing ? (
          <NotAvailableState
            feature="Import history listing"
            endpoint="GET /api/imports"
            gapId="GAP-F3-01"
          />
        ) : history.length === 0 ? (
          <EmptyState
            title="No imports yet"
            description="Upload a CSV or Excel sheet above to bring business leads into your workspace."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
            <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
              <thead className="bg-[#F8F7FC] text-[#464555]">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">File Name</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Status</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Total</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Valid</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Duplicates</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Rejected</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0F4] bg-white">
                {history.map((run) => (
                  <tr key={run.id}>
                    <td className="px-3.5 py-2.5 font-medium text-[#1B1B24]">{run.fileName}</td>
                    <td className="px-3.5 py-2.5">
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
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[#1B1B24]">{run.totalRows}</td>
                    <td className="px-3.5 py-2.5 font-mono text-[#14532D]">{run.validRows}</td>
                    <td className="px-3.5 py-2.5 font-mono text-[#78350F]">{run.duplicateRows}</td>
                    <td className="px-3.5 py-2.5 font-mono text-[#93000A]">{run.rejectedRows}</td>
                    <td className="px-3.5 py-2.5">
                      {run.rejectedRows > 0 ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          loading={downloadingId === run.id}
                          loadingText="..."
                          onClick={() => handleDownloadRejected(run.id)}
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Rejected CSV
                        </Button>
                      ) : (
                        <span className="text-[#464555]">No rejections</span>
                      )}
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
