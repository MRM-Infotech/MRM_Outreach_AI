import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { EmailValidationStatus, Lead, Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { sanitizeSpreadsheetCell } from './xlsx-export.service';

export type ExportPreset = 'default' | 'instantly' | 'smartlead' | 'apollo' | 'hubspot';

export interface ProExportQuery {
  format?: 'csv' | 'xlsx';
  preset?: ExportPreset;
  batchTag?: string;
  emailStatus?: EmailValidationStatus;
  hasEmail?: string;
  hasPhone?: string;
  hasWebsite?: string;
  niche?: string;
  location?: string;
  search?: string;
  leadIds?: string[];
}

@Injectable()
export class ProExportService {
  constructor(private readonly prisma: PrismaService) {}

  async listBatches(organizationId: string) {
    const grouped = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.groupBy({
        by: ['sourceReference'],
        where: { organizationId, deletedAt: null, sourceReference: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { sourceReference: 'desc' } },
        take: 40,
      }),
    );

    return grouped
      .filter((g) => Boolean(g.sourceReference))
      .map((g) => ({
        batchTag: g.sourceReference as string,
        leadCount: g._count._all,
      }));
  }

  private mapLeadByPreset(lead: Lead, preset: ExportPreset): Record<string, string> {
    const socials = ((lead.socialLinks ?? {}) as Record<string, string>) || {};
    const sources = ((lead.fieldSources ?? {}) as Record<string, any>) || {};
    const deep = sources.deepCrawl || {};
    const techStack = Array.isArray(deep.techStack) ? deep.techStack.join(', ') : '';
    const icebreaker = String(sources.icebreaker || lead.aiSummary || '');
    const completeness = String(deep.completenessScore ?? sources.completenessScore ?? '');

    if (preset === 'instantly' || preset === 'smartlead') {
      return {
        email: sanitizeSpreadsheetCell(lead.businessEmail || ''),
        first_name: sanitizeSpreadsheetCell(lead.businessName.split(' ')[0] || 'Team'),
        company_name: sanitizeSpreadsheetCell(lead.businessName),
        website: sanitizeSpreadsheetCell(lead.website || ''),
        phone: sanitizeSpreadsheetCell(lead.businessPhone || ''),
        location: sanitizeSpreadsheetCell(lead.location || lead.city || ''),
        icebreaker: sanitizeSpreadsheetCell(icebreaker),
        custom_niche: sanitizeSpreadsheetCell(lead.businessCategory || ''),
        custom_tech_stack: sanitizeSpreadsheetCell(techStack),
      };
    }

    if (preset === 'hubspot') {
      return {
        'Company name': sanitizeSpreadsheetCell(lead.businessName),
        Email: sanitizeSpreadsheetCell(lead.businessEmail || ''),
        'Phone Number': sanitizeSpreadsheetCell(lead.businessPhone || ''),
        'Website URL': sanitizeSpreadsheetCell(lead.website || ''),
        City: sanitizeSpreadsheetCell(lead.city || lead.location || ''),
        Industry: sanitizeSpreadsheetCell(lead.businessCategory || ''),
        'Lead Status': sanitizeSpreadsheetCell(lead.status),
        Notes: sanitizeSpreadsheetCell(icebreaker),
      };
    }

    if (preset === 'apollo') {
      return {
        Company: sanitizeSpreadsheetCell(lead.businessName),
        Email: sanitizeSpreadsheetCell(lead.businessEmail || ''),
        'Email Status': sanitizeSpreadsheetCell(lead.emailStatus || 'UNKNOWN'),
        'Corporate Phone': sanitizeSpreadsheetCell(lead.businessPhone || ''),
        Website: sanitizeSpreadsheetCell(lead.website || ''),
        'Facebook Url': sanitizeSpreadsheetCell(lead.facebookUrl || socials.facebook || ''),
        'Company Linkedin Url': sanitizeSpreadsheetCell(socials.linkedin || ''),
        City: sanitizeSpreadsheetCell(lead.city || lead.location || ''),
        Technologies: sanitizeSpreadsheetCell(techStack),
      };
    }

    return {
      'Company Name': sanitizeSpreadsheetCell(lead.businessName),
      Email: sanitizeSpreadsheetCell(lead.businessEmail || ''),
      'Email Status': sanitizeSpreadsheetCell(lead.emailStatus || 'UNKNOWN'),
      Phone: sanitizeSpreadsheetCell(lead.businessPhone || ''),
      WhatsApp: sanitizeSpreadsheetCell(socials.whatsapp || ''),
      Website: sanitizeSpreadsheetCell(lead.website || ''),
      Facebook: sanitizeSpreadsheetCell(lead.facebookUrl || socials.facebook || ''),
      Instagram: sanitizeSpreadsheetCell(socials.instagram || ''),
      LinkedIn: sanitizeSpreadsheetCell(socials.linkedin || ''),
      'Category / Niche': sanitizeSpreadsheetCell(lead.businessCategory || ''),
      'Location / Address': sanitizeSpreadsheetCell(lead.address || lead.location || ''),
      'Tech Stack': sanitizeSpreadsheetCell(techStack),
      'Completeness Score': completeness,
      'AI Icebreaker': sanitizeSpreadsheetCell(icebreaker),
      'Batch Tag': sanitizeSpreadsheetCell(lead.sourceReference || ''),
    };
  }

  async queryFilteredLeads(organizationId: string, q: ProExportQuery): Promise<Lead[]> {
    const where: Prisma.LeadWhereInput = {
      organizationId,
      deletedAt: null,
      isArchived: false,
    };

    if (q.leadIds && q.leadIds.length > 0) {
      where.id = { in: q.leadIds };
    } else {
      if (q.batchTag?.trim()) where.sourceReference = q.batchTag.trim();
      if (q.emailStatus) where.emailStatus = q.emailStatus;
      if (q.hasEmail === 'true') where.businessEmail = { not: null };
      if (q.hasPhone === 'true') where.businessPhone = { not: null };
      if (q.hasWebsite === 'true') where.website = { not: null };
      else if (q.hasWebsite === 'false') where.website = null;
      if (q.niche?.trim()) {
        where.businessCategory = { contains: q.niche.trim(), mode: 'insensitive' };
      }
      if (q.location?.trim()) {
        where.location = { contains: q.location.trim(), mode: 'insensitive' };
      }
      if (q.search?.trim()) {
        const s = q.search.trim();
        where.OR = [
          { businessName: { contains: s, mode: 'insensitive' } },
          { businessEmail: { contains: s, mode: 'insensitive' } },
          { location: { contains: s, mode: 'insensitive' } },
        ];
      }
    }

    return this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 5000,
      }),
    );
  }

  async generateProExport(organizationId: string, q: ProExportQuery) {
    const preset: ExportPreset = q.preset || 'default';
    const format = q.format === 'xlsx' ? 'xlsx' : 'csv';
    const leads = await this.queryFilteredLeads(organizationId, q);
    const rows = leads.map((l) => this.mapLeadByPreset(l, preset));

    const headers =
      rows.length > 0
        ? Object.keys(rows[0])
        : ['Company Name', 'Email', 'Phone', 'Website', 'Location'];

    const tagPart = (q.batchTag || preset).replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `mrm_${tagPart}_${Date.now()}.${format}`;

    if (format === 'csv') {
      const escape = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csvLines = [
        headers.map(escape).join(','),
        ...rows.map((r) => headers.map((h) => escape(r[h] ?? '')).join(',')),
      ];
      return {
        buffer: Buffer.from(`\uFEFF${csvLines.join('\n')}`, 'utf-8'),
        contentType: 'text/csv; charset=utf-8',
        filename,
        rowCount: rows.length,
      };
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = 'MRM Outreach AI';
    const ws = wb.addWorksheet('Leads');
    ws.addRow(headers);
    ws.getRow(1).font = { bold: true };
    for (const r of rows) {
      ws.addRow(headers.map((h) => r[h] ?? ''));
    }
    const raw = await wb.xlsx.writeBuffer();
    return {
      buffer: Buffer.from(raw),
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename,
      rowCount: rows.length,
    };
  }
}
