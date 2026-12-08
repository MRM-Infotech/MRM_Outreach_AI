'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { readSheet } from 'read-excel-file/browser';
import { z } from 'zod';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Save,
  Table2,
  Trash2,
  Upload,
} from 'lucide-react';
import { templatesListSchema, type TemplateRecord } from '@/contracts';
import { apiRequest, downloadAuthenticatedBlob } from '@/lib/api-client';
import { useCan } from '@/lib/auth-context';
import {
  autoMapHeader,
  parseCsvHeaderLine,
  SUPPORTED_FIELD_MAP,
  SUPPORTED_FIELDS,
} from '@/lib/templateFields';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  ForbiddenState,
  NotAvailableState,
  StatusChip,
} from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';

interface ColumnMappingRow {
  id: string;
  header: string;
  mappedField: string | null;
}

const MAX_TEMPLATE_FILE_BYTES = 2 * 1024 * 1024;

function createRow(header: string, mappedField?: string | null): ColumnMappingRow {
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    header,
    mappedField: mappedField !== undefined ? mappedField : autoMapHeader(header),
  };
}

const DEFAULT_ROWS: ColumnMappingRow[] = [
  createRow('Business Name', 'businessName'),
  createRow('Phone', 'phone'),
  createRow('Address', 'address'),
  createRow('Website', 'website'),
  createRow('Email Address', 'email'),
  createRow('Email Validation Status', 'emailStatus'),
];

const templateMutationSchema = z.object({
  template: z
    .object({
      id: z.string(),
      name: z.string().optional(),
    })
    .optional(),
  id: z.string().optional(),
});

const exportQueueResponseSchema = z.object({
  exportId: z.string().optional(),
  id: z.string().optional(),
  status: z.string().optional(),
  downloadUrl: z.string().nullable().optional(),
});

export default function TemplateMapperStudio() {
  const canManage = useCan('templates:manage');
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [templateName, setTemplateName] = useState('Local Business Outreach Layout');
  const [rows, setRows] = useState<ColumnMappingRow[]>(DEFAULT_ROWS);
  const [newColumnHeader, setNewColumnHeader] = useState('');

  const [savedTemplates, setSavedTemplates] = useState<TemplateRecord[]>([]);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [gapMutationMissing, setGapMutationMissing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TemplateRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadTemplates = useCallback(async () => {
    const res = await apiRequest('/templates', {
      method: 'GET',
      schema: templatesListSchema,
    });
    if (res.ok && res.data) {
      setSavedTemplates(res.data);
    }
  }, []);

  useEffect(() => {
    if (canManage) {
      void loadTemplates();
    }
  }, [canManage, loadTemplates]);

  const stats = useMemo(() => {
    const mapped = rows.filter((r) => Boolean(r.mappedField)).length;
    const unsupported = rows.filter((r) => !r.mappedField);
    return { total: rows.length, mapped, unsupported };
  }, [rows]);

  if (!canManage) {
    return (
      <ForbiddenState message="Creating and editing spreadsheet templates requires Manager or Admin permissions." />
    );
  }

  const handleSelectSavedTemplate = (tpl: TemplateRecord) => {
    const mappedRows = (tpl.headers ?? []).map((header) =>
      createRow(header, tpl.columnMapping?.[header] ?? null),
    );
    if (mappedRows.length === 0) return;
    setTemplateName(tpl.name);
    setRows(mappedRows);
    setActiveTemplateId(tpl.id);
    setErrorMessage(null);
    toast.info(`Loaded template "${tpl.name}".`);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    const file = event.target.files?.[0];
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.csv') && !lowerName.endsWith('.xlsx')) {
      setErrorMessage('Please upload a .csv or .xlsx template file.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_TEMPLATE_FILE_BYTES) {
      setErrorMessage('Template sample file must be 2 MB or smaller.');
      event.target.value = '';
      return;
    }

    setIsParsingFile(true);
    try {
      let headers: string[] = [];
      if (lowerName.endsWith('.csv')) {
        const text = await file.text();
        const firstLine = text.split(/\r?\n/).find((line) => line.trim().length > 0) ?? '';
        headers = parseCsvHeaderLine(firstLine);
      } else {
        const sheetRows = await readSheet(file);
        const firstRow = sheetRows[0] ?? [];
        headers = firstRow
          .map((cell) => (cell === null || cell === undefined ? '' : String(cell).trim()))
          .filter(Boolean)
          .slice(0, 40);
      }

      if (headers.length === 0) {
        setErrorMessage('No header row was found in the uploaded file.');
        return;
      }

      const seen = new Set<string>();
      const uniqueHeaders = headers.filter((h) => {
        const key = h.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      setRows(uniqueHeaders.map((header) => createRow(header)));
      setTemplateName(file.name.replace(/\.(csv|xlsx)$/i, ''));
      setActiveTemplateId(null);
      toast.success(`Extracted ${uniqueHeaders.length} column headers from ${file.name}.`);
    } catch {
      setErrorMessage('Could not parse headers from that spreadsheet.');
    } finally {
      setIsParsingFile(false);
      event.target.value = '';
    }
  };

  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newColumnHeader.trim();
    if (!cleaned) return;
    if (rows.length >= 40) {
      setErrorMessage('Maximum of 40 columns per template.');
      return;
    }
    if (rows.some((r) => r.header.toLowerCase() === cleaned.toLowerCase())) {
      setErrorMessage(`Column "${cleaned}" already exists.`);
      return;
    }
    setErrorMessage(null);
    setRows((prev) => [...prev, createRow(cleaned)]);
    setNewColumnHeader('');
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    setRows((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const buildPayload = () => {
    const cleanName = templateName.trim();
    const validRows = rows.filter((r) => r.header.trim().length > 0);
    if (cleanName.length < 2) {
      setErrorMessage('Template name must be at least 2 characters.');
      return null;
    }
    if (validRows.length === 0) {
      setErrorMessage('Add at least one column before saving.');
      return null;
    }
    const headers = validRows.map((r) => r.header.trim());
    const columnMapping: Record<string, string | null> = {};
    for (const row of validRows) {
      columnMapping[row.header.trim()] = row.mappedField;
    }
    return { name: cleanName, headers, columnMapping };
  };

  const handleSave = async (asNew = false) => {
    if (isSaving) return;
    setErrorMessage(null);
    setGapMutationMissing(false);
    const payload = buildPayload();
    if (!payload) return;

    setIsSaving(true);
    const updatingExisting = Boolean(activeTemplateId && !asNew);
    const res = await apiRequest(
      updatingExisting ? `/templates/${encodeURIComponent(activeTemplateId!)}` : '/templates',
      {
        method: updatingExisting ? 'PATCH' : 'POST',
        body: payload,
        schema: templateMutationSchema,
      },
    );
    setIsSaving(false);

    if (res.ok) {
      const savedId = res.data?.template?.id ?? res.data?.id ?? activeTemplateId;
      if (savedId) setActiveTemplateId(savedId);
      toast.success(updatingExisting ? 'Template updated.' : 'Template created.');
      await loadTemplates();
    } else if (updatingExisting && (res.status === 404 || res.status === 501)) {
      setGapMutationMissing(true);
    } else {
      setErrorMessage(res.error ?? 'Could not save template.');
    }
  };

  const handleDeleteTemplate = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setGapMutationMissing(false);
    const res = await apiRequest(`/templates/${encodeURIComponent(deleteTarget.id)}`, {
      method: 'DELETE',
    });
    setDeleting(false);

    if (res.ok) {
      if (activeTemplateId === deleteTarget.id) setActiveTemplateId(null);
      toast.success(`Deleted template "${deleteTarget.name}".`);
      setDeleteTarget(null);
      await loadTemplates();
    } else if (res.status === 404 || res.status === 501) {
      setGapMutationMissing(true);
      setDeleteTarget(null);
    } else {
      toast.error(res.error ?? 'Could not delete template.');
    }
  };

  const handleQuickExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    const payload = buildPayload();
    if (!payload) {
      setIsExporting(false);
      return;
    }

    let templateId = activeTemplateId;
    if (!templateId) {
      const createRes = await apiRequest('/templates', {
        method: 'POST',
        body: payload,
        schema: templateMutationSchema,
      });
      if (!createRes.ok) {
        setErrorMessage(createRes.error ?? 'Save template before exporting.');
        setIsExporting(false);
        return;
      }
      templateId = createRes.data?.template?.id ?? createRes.data?.id ?? null;
      if (templateId) setActiveTemplateId(templateId);
      await loadTemplates();
    }

    const expRes = await apiRequest('/exports', {
      method: 'POST',
      body: { templateId },
      schema: exportQueueResponseSchema,
    });
    setIsExporting(false);

    if (expRes.ok) {
      const exportId = expRes.data?.exportId ?? expRes.data?.id;
      toast.success('Excel export generated.');
      if (exportId) {
        await downloadAuthenticatedBlob(
          `/exports/${encodeURIComponent(exportId)}/download`,
          `${templateName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.xlsx`,
        );
      }
    } else {
      setErrorMessage(expRes.error ?? 'Could not queue XLSX export.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            Spreadsheet Templates
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Define exact column headers and ordering for imports and Excel exports. Unsupported columns are explicitly marked blank.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx"
            onChange={handleFileUpload}
            className="hidden"
            aria-label="Upload sample CSV or XLSX spreadsheet"
          />
          <Button
            variant="secondary"
            size="sm"
            loading={isParsingFile}
            loadingText="Reading..."
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Extract From Sheet
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={isSaving}
            loadingText="Saving..."
            onClick={() => handleSave(false)}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            {activeTemplateId ? 'Update Template' : 'Save Template'}
          </Button>
          {activeTemplateId && (
            <Button variant="ghost" size="sm" disabled={isSaving} onClick={() => handleSave(true)}>
              Save As New
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            loading={isExporting}
            loadingText="Exporting..."
            onClick={handleQuickExport}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export XLSX
          </Button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#BA1A1A]/30 bg-[#FFDAD6] px-4 py-3 text-xs text-[#93000A]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {gapMutationMissing && (
        <NotAvailableState
          feature="Editing or deleting saved templates"
          endpoint="PATCH /api/templates/:id & DELETE /api/templates/:id"
          gapId="GAP-F3-03"
        />
      )}

      {/* Saved Templates List */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
            <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
              Saved Templates ({savedTemplates.length})
            </h2>
          </div>
          <Link href="/exports" className="text-xs font-medium text-[#3525CD] hover:underline">
            Go to Export Builder
          </Link>
        </div>

        {savedTemplates.length === 0 ? (
          <p className="mt-3 text-xs text-[#464555]">
            No templates saved yet. Customize the columns below and click Save Template.
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {savedTemplates.map((tpl) => {
              const active = activeTemplateId === tpl.id;
              return (
                <div
                  key={tpl.id}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs ${
                    active
                      ? 'border-[#3525CD] bg-[#F2EFFF] text-[#3525CD]'
                      : 'border-[#E3E0F4] bg-[#F8F7FC] text-[#1B1B24]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectSavedTemplate(tpl)}
                    className="font-medium hover:underline"
                  >
                    {tpl.name} ({tpl.headers.length} cols)
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete template ${tpl.name}`}
                    onClick={() => setDeleteTarget(tpl)}
                    className="ml-1 rounded p-0.5 text-[#464555] hover:bg-[#FFDAD6] hover:text-[#93000A]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Column Mapping Editor */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full max-w-md">
            <label htmlFor="template-name" className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Template Name
            </label>
            <input
              id="template-name"
              type="text"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              maxLength={150}
              placeholder="e.g. Dhaka Clinics Outreach Sheet"
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusChip tone="success" label={`${stats.mapped} Mapped`} />
            <StatusChip tone="warning" label={`${stats.unsupported.length} Unsupported (Blank)`} />
          </div>
        </div>

        <div className="divide-y divide-[#E3E0F4] rounded-lg border border-[#E3E0F4]">
          {rows.map((row, index) => {
            const isMapped = Boolean(row.mappedField);
            return (
              <div
                key={row.id}
                className="grid grid-cols-1 items-center gap-3 p-3 sm:grid-cols-12"
              >
                <div className="flex items-center gap-1 sm:col-span-2">
                  <span className="w-6 text-center font-mono text-xs text-[#464555]">{index + 1}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={index === 0}
                    aria-label={`Move ${row.header} up`}
                    onClick={() => handleMove(index, -1)}
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={index === rows.length - 1}
                    aria-label={`Move ${row.header} down`}
                    onClick={() => handleMove(index, 1)}
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>

                <div className="sm:col-span-4">
                  <label htmlFor={`header-${row.id}`} className="sr-only">
                    Column header name
                  </label>
                  <input
                    id={`header-${row.id}`}
                    type="text"
                    value={row.header}
                    maxLength={100}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) => (r.id === row.id ? { ...r, header: e.target.value } : r)),
                      )
                    }
                    className="w-full rounded-lg border border-[#E3E0F4] bg-white px-2.5 py-1.5 text-sm text-[#1B1B24]"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label htmlFor={`field-${row.id}`} className="sr-only">
                    Mapped workspace field
                  </label>
                  <select
                    id={`field-${row.id}`}
                    value={row.mappedField ?? ''}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, mappedField: e.target.value || null } : r,
                        ),
                      )
                    }
                    className="w-full rounded-lg border border-[#E3E0F4] bg-white px-2.5 py-1.5 text-sm text-[#1B1B24]"
                  >
                    <option value="">-- Unsupported (Export Blank) --</option>
                    {SUPPORTED_FIELDS.map((field) => (
                      <option key={field.key} value={field.key}>
                        {field.label} ({field.group})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end">
                  <StatusChip
                    tone={isMapped ? 'success' : 'warning'}
                    label={isMapped ? 'Mapped' : 'Unsupported'}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove column ${row.header}`}
                    onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                  >
                    <Trash2 className="h-4 w-4 text-[#93000A]" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAddColumn} className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor="new-column-input" className="sr-only">
            Add column header
          </label>
          <input
            id="new-column-input"
            type="text"
            value={newColumnHeader}
            onChange={(e) => setNewColumnHeader(e.target.value)}
            maxLength={100}
            placeholder="Add column header (e.g. Website Class, Notes)..."
            className="flex-1 rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
          />
          <Button type="submit" variant="secondary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Column
          </Button>
        </form>
      </section>

      {/* Output Sample Preview */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Table2 className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
            <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
              Output Preview (Exact Column Order)
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-[#464555]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
            Formula cells neutralized on export
          </span>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
          <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
            <thead className="bg-[#F8F7FC] text-[#1B1B24]">
              <tr>
                {rows.map((row) => (
                  <th key={row.id} scope="col" className="whitespace-nowrap px-3.5 py-2.5 font-semibold">
                    {row.header || '(Untitled)'}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white">
              <tr>
                {rows.map((row) => {
                  const field = row.mappedField ? SUPPORTED_FIELD_MAP.get(row.mappedField) : null;
                  return (
                    <td key={row.id} className="whitespace-nowrap px-3.5 py-2.5 text-[#464555]">
                      {field ? (
                        field.sampleValue
                      ) : (
                        <span className="italic text-[#78350F]">(blank — unsupported)</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete saved template?"
        description={`"${deleteTarget?.name ?? ''}" will be removed from this workspace. Past exports remain unaffected.`}
        confirmLabel="Delete Template"
        variant="danger"
        loading={deleting}
        onConfirm={handleDeleteTemplate}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
