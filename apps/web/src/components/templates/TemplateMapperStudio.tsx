'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  autoMapHeader,
  parseCsvHeaderLine,
  SUPPORTED_FIELD_MAP,
  SUPPORTED_FIELDS,
} from '@/lib/templateFields';

interface ColumnMappingRow {
  id: string;
  header: string;
  mappedField: string | null;
}

interface ExportJobResponse {
  exportId: string;
  status: string;
  downloadUrl: string;
}

interface SavedTemplateSummary {
  id: string;
  name: string;
  headers: string[];
  columnMapping: Record<string, string | null>;
}

const MAX_TEMPLATE_FILE_BYTES = 2 * 1024 * 1024; // 2 MB client guard
const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api').replace(
  /\/$/,
  '',
);

function createRow(header: string, mappedField?: string | null): ColumnMappingRow {
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    header,
    mappedField: mappedField !== undefined ? mappedField : autoMapHeader(header),
  };
}

function extractApiError(payload: unknown, fallback: string): string {
  const data = payload as
    | { error?: string | { message?: string }; message?: string | string[] }
    | null
    | undefined;
  const raw =
    (typeof data?.error === 'object' && data.error !== null ? data.error.message : undefined) ??
    data?.message ??
    (typeof data?.error === 'string' ? data.error : undefined);
  if (typeof raw === 'string' && raw.trim().length > 0 && raw.length < 250) {
    return raw;
  }
  if (Array.isArray(raw) && typeof raw[0] === 'string') {
    return raw[0];
  }
  return fallback;
}

const DEFAULT_ROWS: ColumnMappingRow[] = [
  createRow('Business Name', 'businessName'),
  createRow('Phone', 'phone'),
  createRow('Address', 'address'),
  createRow('Facebook Link', 'facebookUrl'),
  createRow('Email Address', 'email'),
  createRow('Email Validation Status', 'emailStatus'),
];

export default function TemplateMapperStudio() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [templateName, setTemplateName] = useState('Local Business Outreach Layout');
  const [rows, setRows] = useState<ColumnMappingRow[]>(DEFAULT_ROWS);
  const [newColumnHeader, setNewColumnHeader] = useState('');

  // Pre-export filters (Proposal v1.1 Section 5.1)
  const [validEmailOnly, setValidEmailOnly] = useState(false);
  const [noWebsiteOnly, setNoWebsiteOnly] = useState(false);
  const [leadStatusFilter, setLeadStatusFilter] = useState<'' | 'NEW' | 'QUALIFIED' | 'EXCLUDED'>(
    '',
  );

  // Saved template & async feedback state
  const [savedTemplates, setSavedTemplates] = useState<SavedTemplateSummary[]>([]);
  const [savedTemplateId, setSavedTemplateId] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<ExportJobResponse | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/templates`, { credentials: 'include' });
        if (!res.ok) return;
        const data = await res.json();
        const list: SavedTemplateSummary[] = Array.isArray(data)
          ? data
          : (data?.templates ?? data?.data ?? []);
        if (!cancelled) setSavedTemplates(list);
      } catch {
        // Keep default template rows if API is unavailable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelectSavedTemplate = (tpl: SavedTemplateSummary) => {
    const mappedRows = (tpl.headers ?? []).map((header) =>
      createRow(header, tpl.columnMapping?.[header] ?? null),
    );
    if (mappedRows.length === 0) return;
    setTemplateName(tpl.name);
    setRows(mappedRows);
    setSavedTemplateId(tpl.id);
    setExportResult(null);
    setErrorMessage(null);
    setSuccessMessage(`Loaded saved template "${tpl.name}".`);
  };

  const stats = useMemo(() => {
    const mapped = rows.filter((r) => Boolean(r.mappedField)).length;
    const unsupported = rows.filter((r) => !r.mappedField);
    return { total: rows.length, mapped, unsupported };
  }, [rows]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const file = event.target.files?.[0];
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.csv') && !lowerName.endsWith('.xlsx')) {
      setErrorMessage('Please upload a .csv or .xlsx template file.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_TEMPLATE_FILE_BYTES) {
      setErrorMessage('Template file must be 2 MB or smaller.');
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

      // Deduplicate identical headers while preserving order
      const seen = new Set<string>();
      const uniqueHeaders = headers.filter((h) => {
        const key = h.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      setRows(uniqueHeaders.map((header) => createRow(header)));
      setTemplateName(file.name.replace(/\.(csv|xlsx)$/i, ''));
      setSavedTemplateId(null);
      setExportResult(null);
      setSuccessMessage(
        `Loaded ${uniqueHeaders.length} columns from ${file.name}. Review auto-mappings below.`,
      );
    } catch {
      setErrorMessage('Could not read headers from that file. Please verify the file format.');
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
      setErrorMessage('Maximum of 40 template columns allowed.');
      return;
    }
    if (rows.some((r) => r.header.toLowerCase() === cleaned.toLowerCase())) {
      setErrorMessage(`Column "${cleaned}" already exists in this template.`);
      return;
    }
    setErrorMessage(null);
    setRows((prev) => [...prev, createRow(cleaned)]);
    setNewColumnHeader('');
    setSavedTemplateId(null);
  };

  const handleHeaderRename = (id: string, value: string) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, header: value } : r)));
    setSavedTemplateId(null);
  };

  const handleMappingChange = (id: string, fieldKey: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, mappedField: fieldKey || null } : r)),
    );
    setSavedTemplateId(null);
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
    setSavedTemplateId(null);
  };

  const handleRemove = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
    setSavedTemplateId(null);
  };

  const saveTemplateToApi = async (): Promise<string | null> => {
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

    const response = await fetch(`${API_BASE}/templates`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cleanName, headers, columnMapping }),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(extractApiError(payload, 'Failed to save template.'));
    }

    const data = await response.json();
    const id = data?.template?.id as string | undefined;
    if (!id) throw new Error('Server did not return a template ID.');

    setSavedTemplateId(id);
    return id;
  };

  const handleSaveTemplate = async () => {
    if (isSaving) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSaving(true);
    try {
      const id = await saveTemplateToApi();
      if (id) {
        setSuccessMessage('Template saved. Header names and order are locked for XLSX export.');
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save template.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleQueueExport = async () => {
    if (isExporting) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsExporting(true);

    try {
      const templateId = savedTemplateId ?? (await saveTemplateToApi());
      if (!templateId) return;

      const filters: Record<string, unknown> = {};
      if (validEmailOnly) filters.validEmailOnly = true;
      if (noWebsiteOnly) filters.noWebsiteOnly = true;
      if (leadStatusFilter) filters.status = leadStatusFilter;

      const response = await fetch(`${API_BASE}/exports`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId, filters }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(extractApiError(payload, 'Failed to queue XLSX export.'));
      }

      const data = (await response.json()) as ExportJobResponse;
      setExportResult(data);
      setSuccessMessage(
        'XLSX export job queued in the background. Use the download button once processing completes.',
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not start export job.');
    } finally {
      setIsExporting(false);
    }
  };

  const downloadHref = exportResult
    ? `${API_BASE.replace(/\/api$/, '')}${exportResult.downloadUrl}`
    : null;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-zinc-300">
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#C6F432]" />
            <span>Template-Based Collection &amp; XLSX Export</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Column Template Mapper
          </h1>
          <p className="max-w-2xl text-sm text-zinc-400">
            Upload a sample spreadsheet or define your own columns. Supported fields enrich from
            traceable sources; unsupported custom columns remain blank and are clearly flagged.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx"
            onChange={handleFileUpload}
            className="hidden"
            aria-label="Upload CSV or XLSX template"
          />
          <button
            type="button"
            disabled={isParsingFile}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3.5 py-2 text-sm font-medium text-zinc-200 transition hover:bg-white/10 disabled:opacity-50"
          >
            {isParsingFile ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            Upload CSV / XLSX
          </button>

          <button
            type="button"
            disabled={isSaving || rows.length === 0}
            onClick={handleSaveTemplate}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-white/10 disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Save Template
          </button>

          <button
            type="button"
            disabled={isExporting || rows.length === 0}
            onClick={handleQueueExport}
            className="btn-lime inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm disabled:opacity-50"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Generate XLSX
          </button>
        </div>
      </div>

      {/* Status Alerts */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
          {downloadHref && (
            <a
              href={downloadHref}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-800"
            >
              <Download className="h-3.5 w-3.5" />
              Download XLSX
            </a>
          )}
        </div>
      )}

      {savedTemplates.length > 0 && (
        <div className="glass-card flex flex-wrap items-center gap-2 rounded-xl px-4 py-2.5 text-xs">
          <span className="font-medium text-zinc-400">Saved Templates:</span>
          {savedTemplates.map((tpl) => {
            const active = savedTemplateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectSavedTemplate(tpl)}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  active
                    ? 'bg-[#C6F432] text-[#0B0B0C] font-semibold'
                    : 'border border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/10'
                }`}
              >
                {tpl.name} ({tpl.headers?.length ?? 0} cols)
              </button>
            );
          })}
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Mapping Table */}
        <section className="glass-card space-y-4 rounded-2xl p-5 lg:col-span-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full max-w-sm">
              <label
                htmlFor="template-name"
                className="mb-1 block text-xs font-medium text-zinc-400"
              >
                Template Name
              </label>
              <input
                id="template-name"
                type="text"
                value={templateName}
                onChange={(e) => {
                  setTemplateName(e.target.value);
                  setSavedTemplateId(null);
                }}
                maxLength={150}
                placeholder="e.g. Dhaka Restaurants Sheet"
                className="w-full rounded-lg border border-white/10 bg-[#121316] px-3 py-2 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-[#C6F432]/60"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {stats.mapped} Supported
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800">
                <AlertTriangle className="h-3.5 w-3.5" />
                {stats.unsupported.length} Unsupported (Blank)
              </span>
            </div>
          </div>

          {/* Column Rows */}
          <div className="divide-y divide-white/10 rounded-xl border border-white/10">
            {rows.map((row, index) => {
              const isMapped = Boolean(row.mappedField);
              return (
                <div
                  key={row.id}
                  className="grid grid-cols-1 items-center gap-3 p-3 transition hover:bg-white/[0.03] sm:grid-cols-12"
                >
                  {/* Order Controls */}
                  <div className="flex items-center gap-1 sm:col-span-2">
                    <span className="w-5 text-center font-mono text-xs text-zinc-400">
                      {index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleMove(index, -1)}
                      disabled={index === 0}
                      aria-label={`Move ${row.header} up`}
                      className="rounded-md p-1 text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(index, 1)}
                      disabled={index === rows.length - 1}
                      aria-label={`Move ${row.header} down`}
                      className="rounded-md p-1 text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Header Name Input */}
                  <div className="sm:col-span-4">
                    <label htmlFor={`header-${row.id}`} className="sr-only">
                      Export Column Header
                    </label>
                    <input
                      id={`header-${row.id}`}
                      type="text"
                      value={row.header}
                      maxLength={100}
                      onChange={(e) => handleHeaderRename(row.id, e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#121316] px-2.5 py-1.5 text-sm font-medium text-white outline-none focus:border-[#C6F432]/60"
                    />
                  </div>

                  {/* Field Selector */}
                  <div className="sm:col-span-4">
                    <label htmlFor={`field-${row.id}`} className="sr-only">
                      Mapped Supported Field
                    </label>
                    <select
                      id={`field-${row.id}`}
                      value={row.mappedField ?? ''}
                      onChange={(e) => handleMappingChange(row.id, e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#121316] px-2.5 py-1.5 text-sm text-zinc-200 outline-none focus:border-[#C6F432]/60"
                    >
                      <option value="">-- Unsupported (Export Blank) --</option>
                      {SUPPORTED_FIELDS.map((field) => (
                        <option key={field.key} value={field.key}>
                          {field.label} ({field.group})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Status + Remove */}
                  <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end">
                    <span
                      className={
                        isMapped
                          ? 'rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-500/30'
                          : 'rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300 ring-1 ring-amber-500/30'
                      }
                    >
                      {isMapped ? 'Mapped' : 'Blank'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemove(row.id)}
                      aria-label={`Remove column ${row.header}`}
                      className="rounded-md p-1.5 text-zinc-400 transition hover:bg-red-500/15 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add Custom Column Bar */}
          <form onSubmit={handleAddColumn} className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="new-column-input" className="sr-only">
              Add a column header
            </label>
            <input
              id="new-column-input"
              type="text"
              value={newColumnHeader}
              onChange={(e) => setNewColumnHeader(e.target.value)}
              maxLength={100}
              placeholder="Add column header (e.g. Website, Owner Notes)..."
              className="flex-1 rounded-lg border border-white/10 bg-[#121316] px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-[#C6F432]/60"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.06] px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10"
            >
              <Plus className="h-4 w-4" />
              Add Column
            </button>
          </form>
        </section>

        {/* Right: Export Filters & Policy Notice */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="glass-card rounded-2xl p-5">
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
              <SlidersHorizontal className="h-4 w-4 text-[#C6F432]" />
              <h2>Pre-Export Filters</h2>
            </div>

            <div className="space-y-3.5 text-sm">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={validEmailOnly}
                  onChange={(e) => setValidEmailOnly(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                />
                <span>
                  <span className="block font-medium text-white">
                    Valid emails only
                  </span>
                  <span className="block text-xs text-zinc-400">
                    Include only leads marked VALID by four-state email analysis.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={noWebsiteOnly}
                  onChange={(e) => setNoWebsiteOnly(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#121316] text-[#C6F432] focus:ring-[#C6F432]"
                />
                <span>
                  <span className="block font-medium text-white">
                    No-website businesses only
                  </span>
                  <span className="block text-xs text-zinc-400">
                    Target businesses missing a website for web design outreach.
                  </span>
                </span>
              </label>

              <div className="pt-1">
                <label
                  htmlFor="lead-status-filter"
                  className="mb-1 block text-xs font-medium text-zinc-400"
                >
                  Lead Lifecycle Status
                </label>
                <select
                  id="lead-status-filter"
                  value={leadStatusFilter}
                  onChange={(e) =>
                    setLeadStatusFilter(e.target.value as '' | 'NEW' | 'QUALIFIED' | 'EXCLUDED')
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#121316] px-3 py-2 text-sm text-zinc-200 outline-none focus:border-[#C6F432]/60"
                >
                  <option value="">All statuses</option>
                  <option value="NEW">NEW</option>
                  <option value="QUALIFIED">QUALIFIED</option>
                  <option value="EXCLUDED">EXCLUDED</option>
                </select>
              </div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5 text-xs leading-relaxed text-zinc-400">
            <p className="mb-1.5 font-semibold text-white">
              Export Safeguards (v1.1)
            </p>
            <ul className="list-disc space-y-1 pl-4">
              <li>Exact header names and order are preserved in the generated XLSX.</li>
              <li>Formula-like cells (=, +, -, @) are automatically neutralized on export.</li>
              <li>A separate Sources &amp; Metadata worksheet records field provenance.</li>
              <li>Unsupported columns stay blank and are listed on an Unsupported Columns tab.</li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Bottom: Live Sample Mapping Preview */}
      <section className="glass-card rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Table2 className="h-4 w-4 text-[#C6F432]" />
            <h2 className="text-sm font-semibold text-white">
              XLSX Output Preview (Sample Row)
            </h2>
          </div>
          <span className="text-xs text-zinc-500">
            {rows.length} column{rows.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          <table className="min-w-full divide-y divide-zinc-200 text-left text-xs dark:divide-zinc-800">
            <thead className="bg-zinc-50 dark:bg-zinc-900/70">
              <tr>
                {rows.map((row) => (
                  <th
                    key={row.id}
                    scope="col"
                    className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-zinc-800 dark:text-zinc-200"
                  >
                    {row.header || '(Untitled)'}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white dark:divide-zinc-800 dark:bg-zinc-950">
              <tr>
                {rows.map((row) => {
                  const field = row.mappedField ? SUPPORTED_FIELD_MAP.get(row.mappedField) : null;
                  return (
                    <td
                      key={row.id}
                      className="whitespace-nowrap px-3.5 py-2.5 text-zinc-700 dark:text-zinc-300"
                    >
                      {field ? (
                        field.sampleValue
                      ) : (
                        <span className="italic text-amber-600 dark:text-amber-400">
                          (blank — unsupported)
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
