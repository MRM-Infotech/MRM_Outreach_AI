import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { Lead } from '@prisma/client';

export const SUPPORTED_EXPORT_FIELDS = new Set([
  'businessName',
  'category',
  'email',
  'emailStatus',
  'emailReasonCode',
  'emailCheckedAt',
  'phone',
  'address',
  'city',
  'country',
  'websiteUrl',
  'facebookUrl',
  'linkedinUrl',
  'status',
]);

export interface ExportTemplateSpec {
  headers: string[];
  columnMapping: Record<string, string | null>;
}

/**
 * Neutralizes Excel/LibreOffice formula injection.
 * Any value starting with =, +, -, @, tab, or CR is prefixed with a single quote.
 */
export function sanitizeSpreadsheetCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function extractLeadField(lead: Lead, fieldName: string | null): string {
  if (!fieldName || !SUPPORTED_EXPORT_FIELDS.has(fieldName)) {
    return ''; // Unsupported columns MUST remain blank (never fabricated)
  }

  const socials = (lead.socialLinks ?? {}) as Record<string, string>;

  switch (fieldName) {
    case 'businessName':
      return sanitizeSpreadsheetCell(lead.businessName);
    case 'category':
      return sanitizeSpreadsheetCell(lead.businessCategory ?? '');
    case 'email':
      return sanitizeSpreadsheetCell(lead.businessEmail ?? '');
    case 'emailStatus':
      return sanitizeSpreadsheetCell(lead.emailStatus ?? lead.verificationStatus ?? '');
    case 'emailReasonCode':
      return sanitizeSpreadsheetCell(lead.emailReasonCode ?? '');
    case 'emailCheckedAt':
      return lead.emailCheckedAt ? lead.emailCheckedAt.toISOString() : '';
    case 'phone':
      return sanitizeSpreadsheetCell(lead.businessPhone ?? '');
    case 'address':
      return sanitizeSpreadsheetCell(lead.address ?? lead.location ?? '');
    case 'city':
      return sanitizeSpreadsheetCell(lead.city ?? '');
    case 'country':
      return sanitizeSpreadsheetCell(lead.country ?? '');
    case 'websiteUrl':
      return sanitizeSpreadsheetCell(lead.website ?? '');
    case 'facebookUrl':
      return sanitizeSpreadsheetCell(lead.facebookUrl ?? socials.facebook ?? '');
    case 'linkedinUrl':
      return sanitizeSpreadsheetCell(socials.linkedin ?? '');
    case 'status':
      return sanitizeSpreadsheetCell(lead.status);
    default:
      return '';
  }
}

async function buildLeadsWorkbook(params: {
  leads: Lead[];
  template?: ExportTemplateSpec;
  selectedColumns?: string[];
}): Promise<{ workbook: ExcelJS.Workbook; rowCount: number; unsupportedColumns: string[] }> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'MRM Outreach AI';
  workbook.created = new Date();

  const leadsSheet = workbook.addWorksheet('Leads');
  const provenanceSheet = workbook.addWorksheet('Sources & Metadata');

  const unsupportedColumns: string[] = [];
  let orderedHeaders: string[];
  let headerToField: Record<string, string | null> = {};

  if (params.template) {
    orderedHeaders = [...params.template.headers];
    headerToField = { ...params.template.columnMapping };

    for (const h of orderedHeaders) {
      const mapped = headerToField[h];
      if (!mapped || !SUPPORTED_EXPORT_FIELDS.has(mapped)) {
        unsupportedColumns.push(h);
      }
    }

    if (!Object.values(headerToField).includes('emailStatus')) {
      orderedHeaders = [...orderedHeaders, 'Email Validation Status'];
      headerToField['Email Validation Status'] = 'emailStatus';
    }
  } else {
    const cols =
      params.selectedColumns && params.selectedColumns.length > 0
        ? params.selectedColumns.filter((c) => SUPPORTED_EXPORT_FIELDS.has(c))
        : [
            'businessName',
            'category',
            'email',
            'emailStatus',
            'phone',
            'address',
            'websiteUrl',
            'facebookUrl',
          ];
    orderedHeaders = cols;
    for (const c of cols) headerToField[c] = c;
  }

  leadsSheet.addRow(orderedHeaders.map(sanitizeSpreadsheetCell));
  leadsSheet.getRow(1).font = { bold: true };

  provenanceSheet.addRow([
    'Lead ID',
    'Business Name',
    'Email Status',
    'Email Source',
    'Email Checked At',
    'Field Sources & Confidence (JSON)',
  ]);
  provenanceSheet.getRow(1).font = { bold: true };

  for (const lead of params.leads) {
    const rowValues = orderedHeaders.map((header) =>
      extractLeadField(lead, headerToField[header] ?? null),
    );
    leadsSheet.addRow(rowValues);

    provenanceSheet.addRow([
      lead.id,
      sanitizeSpreadsheetCell(lead.businessName),
      sanitizeSpreadsheetCell(lead.emailStatus ?? lead.verificationStatus ?? ''),
      sanitizeSpreadsheetCell(lead.emailSource ?? ''),
      lead.emailCheckedAt ? lead.emailCheckedAt.toISOString() : '',
      sanitizeSpreadsheetCell(JSON.stringify(lead.fieldSources ?? {})),
    ]);
  }

  if (unsupportedColumns.length > 0) {
    const noticeSheet = workbook.addWorksheet('Unsupported Columns');
    noticeSheet.addRow(['Column Header', 'Status', 'Note']);
    noticeSheet.getRow(1).font = { bold: true };
    for (const col of unsupportedColumns) {
      noticeSheet.addRow([
        sanitizeSpreadsheetCell(col),
        'UNSUPPORTED_IN_V1_1',
        'Left blank intentionally — no reliable supported source configured.',
      ]);
    }
  }

  return { workbook, rowCount: params.leads.length, unsupportedColumns };
}

export async function generateLeadsXlsxBuffer(params: {
  leads: Lead[];
  template?: ExportTemplateSpec;
  selectedColumns?: string[];
}): Promise<{ buffer: Buffer; rowCount: number; unsupportedColumns: string[] }> {
  const { workbook, rowCount, unsupportedColumns } = await buildLeadsWorkbook(params);
  const raw = await workbook.xlsx.writeBuffer();
  return { buffer: Buffer.from(raw), rowCount, unsupportedColumns };
}

export async function generateLeadsXlsx(params: {
  exportDir: string;
  exportId: string;
  leads: Lead[];
  template?: ExportTemplateSpec;
  selectedColumns?: string[];
}): Promise<{ filePath: string; rowCount: number; unsupportedColumns: string[] }> {
  const safeExportDir = path.resolve(params.exportDir);
  await fs.mkdir(safeExportDir, { recursive: true });

  const { workbook, rowCount, unsupportedColumns } = await buildLeadsWorkbook(params);

  const safeId = params.exportId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeFilename = `export_${safeId}_${crypto.randomBytes(6).toString('hex')}.xlsx`;
  const filePath = path.resolve(safeExportDir, safeFilename);
  if (!filePath.startsWith(safeExportDir + path.sep)) {
    throw new Error('Invalid export file path');
  }

  await workbook.xlsx.writeFile(filePath);

  return { filePath, rowCount, unsupportedColumns };
}

@Injectable()
export class XlsxExportService {
  generateLeadsXlsx(params: {
    exportDir: string;
    exportId: string;
    leads: Lead[];
    template?: ExportTemplateSpec;
    selectedColumns?: string[];
  }) {
    return generateLeadsXlsx(params);
  }

  sanitizeSpreadsheetCell(value: unknown): string {
    return sanitizeSpreadsheetCell(value);
  }
}
