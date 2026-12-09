import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { EmailAnalyzerService } from './services/email-analyzer.service';
import { IntegrationsService } from '../integrations/integrations.service';
import { MlService } from '../ml/ml.service';
import { ProExportService } from './services/pro-export.service';
import { LeadStatus, Prisma, UserRole, VerificationStatus } from '@prisma/client';
import { maskEmailAddress } from '../../common/utils/permissions.util';
import { callGeminiGenerateContent } from '../../common/utils/gemini-http.util';
import { generateLeadsXlsxBuffer } from './services/xlsx-export.service';
import ExcelJS from 'exceljs';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { QueryLeadsDto } from './dto/query-leads.dto';
import {
  CommitImportDto,
  DuplicateStrategy,
  ImportPreviewRowDto,
} from './dto/import-lead.dto';
import {
  CreateLeadActivityDto,
  UpdateLeadStageDto,
} from './dto/lead-activity.dto';
import {
  parseAndMapCsv,
  normalizeEmail,
  normalizeDomain,
  normalizeBusinessName,
} from './utils/csv-parser.util';

@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    private readonly emailAnalyzer?: EmailAnalyzerService,
    private readonly integrations?: IntegrationsService,
    private readonly proExportService?: ProExportService,
    @Optional() private readonly mlService?: MlService,
  ) {}

  private async getOrCreateDefaultOrgId(orgId?: string): Promise<string> {
    if (!orgId) {
      throw new BadRequestException('Organization context is required');
    }
    return orgId;
  }

  async findAll(query: QueryLeadsDto, orgId?: string, role?: UserRole) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const page = Math.max(Number(query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
    const skip = (page - 1) * limit;

    const where: Prisma.LeadWhereInput = {
      organizationId,
      deletedAt: null,
      isArchived: false,
    };

    if (query.status) {
      where.status = query.status;
    }

    if (query.category && query.category !== 'ALL') {
      where.businessCategory = query.category;
    }

    if (query.location && query.location !== 'ALL') {
      where.location = query.location;
    }

    if (query.hasEmail === 'true') {
      where.businessEmail = { not: null };
    } else if (query.hasEmail === 'false') {
      where.businessEmail = null;
    }

    if (query.hasWebsite === 'true') {
      where.website = { not: null };
    } else if (query.hasWebsite === 'false') {
      where.website = null;
    }

    if ((query as any).emailStatus) {
      where.emailStatus = (query as any).emailStatus;
    }

    if ((query as any).source) {
      where.sourceName = (query as any).source;
    }

    if ((query as any).websiteClass && (query as any).websiteClass !== 'ALL') {
      const wc = (query as any).websiteClass;
      if (wc === 'NO_WEBSITE') {
        where.website = null;
      } else if (wc === 'BROKEN') {
        where.websiteAudits = { some: { status: 'FAILED' } };
      } else if (wc === 'OUTDATED') {
        where.websiteAudits = { some: { mobileFriendly: false } };
      } else if (wc === 'FUNCTIONAL') {
        where.websiteAudits = { some: { mobileFriendly: true, status: 'COMPLETED' } };
      }
    }

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { businessName: { contains: s, mode: 'insensitive' } },
        { businessEmail: { contains: s, mode: 'insensitive' } },
        { location: { contains: s, mode: 'insensitive' } },
        { businessCategory: { contains: s, mode: 'insensitive' } },
        { website: { contains: s, mode: 'insensitive' } },
      ];
    }

    const sortBy = (query as any).sortBy || 'createdAt';
    const sortDir = (query as any).sortDir === 'asc' ? 'asc' : 'desc';
    const orderBy =
      sortBy === 'businessName'
        ? { businessName: sortDir as 'asc' | 'desc' }
        : sortBy === 'city'
          ? { city: sortDir as 'asc' | 'desc' }
          : { createdAt: sortDir as 'asc' | 'desc' };

    const [total, data] = await this.prisma.withWorkspace(organizationId, (tx) =>
      Promise.all([
        tx.lead.count({ where }),
        tx.lead.findMany({
          where,
          skip,
          take: limit,
          orderBy,
        }),
      ]),
    );

    const safeData =
      role === UserRole.VIEWER
        ? data.map((lead) => ({
            ...lead,
            businessEmail: maskEmailAddress(lead.businessEmail),
            normalizedEmail: maskEmailAddress(lead.normalizedEmail),
            emailSuggestion: null,
          }))
        : data;

    return {
      data: safeData,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async findOne(id: string, orgId?: string, role?: UserRole) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const lead = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.findFirst({
        where: {
          id,
          organizationId,
          deletedAt: null,
        },
        include: {
          contacts: true,
          notes: true,
          emailLogs: {
            orderBy: { createdAt: 'desc' },
            take: 10,
          },
        },
      }),
    );

    if (!lead) {
      throw new NotFoundException(`Lead with ID "${id}" not found`);
    }

    if (role === UserRole.VIEWER) {
      return {
        ...lead,
        businessEmail: maskEmailAddress(lead.businessEmail),
        normalizedEmail: maskEmailAddress(lead.normalizedEmail),
        emailSuggestion: null,
      };
    }

    return lead;
  }

  async create(dto: CreateLeadDto, orgId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const normalizedEmailVal = normalizeEmail(dto.businessEmail);
    const normalizedDomainVal = normalizeDomain(dto.website, dto.businessEmail);
    const normalizedBusinessNameVal = normalizeBusinessName(dto.businessName);

    if (normalizedEmailVal) {
      const existing = await this.prisma.lead.findFirst({
        where: {
          organizationId,
          normalizedEmail: normalizedEmailVal,
          deletedAt: null,
        },
      });

      if (existing) {
        throw new ConflictException(
          `A lead with email "${dto.businessEmail}" already exists for this organization.`,
        );
      }
    }

    return this.prisma.lead.create({
      data: {
        ...dto,
        organizationId,
        normalizedEmail: normalizedEmailVal,
        normalizedDomain: normalizedDomainVal,
        normalizedBusinessName: normalizedBusinessNameVal,
      },
    });
  }

  async update(id: string, dto: UpdateLeadDto, orgId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);

    return this.prisma.withWorkspace(organizationId, async (tx) => {
      const existingLead = await tx.lead.findFirst({
        where: { id, organizationId, deletedAt: null },
      });

      if (!existingLead) {
        throw new NotFoundException(`Lead with ID "${id}" not found`);
      }

      const data: Prisma.LeadUpdateInput = { ...dto };

      if (dto.businessEmail !== undefined) {
        const cleanEmail = dto.businessEmail.trim();
        data.businessEmail = cleanEmail || null;
        const normalizedEmailVal = normalizeEmail(cleanEmail);
        data.normalizedEmail = normalizedEmailVal;

        if (normalizedEmailVal) {
          const existing = await tx.lead.findFirst({
            where: {
              organizationId,
              normalizedEmail: normalizedEmailVal,
              id: { not: id },
              deletedAt: null,
            },
          });
          if (existing) {
            throw new ConflictException(
              `Another lead with email "${dto.businessEmail}" already exists.`,
            );
          }
        }
      }

      if (dto.website !== undefined) {
        data.website = dto.website.trim() || null;
      }

      if (dto.website !== undefined || dto.businessEmail !== undefined) {
        data.normalizedDomain = normalizeDomain(
          dto.website ?? existingLead.website ?? undefined,
          dto.businessEmail ?? existingLead.businessEmail ?? undefined,
        );
      }

      if (dto.businessName !== undefined) {
        data.normalizedBusinessName = normalizeBusinessName(dto.businessName);
      }

      return tx.lead.update({
        where: { id },
        data,
      });
    });
  }

  async remove(id: string, orgId?: string) {
    await this.findOne(id, orgId);

    return this.prisma.lead.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isArchived: true,
      },
    });
  }

  // --- CSV Import Engine ---

  private async normalizeUploadToCsvBuffer(fileBuffer: Buffer, filename?: string): Promise<Buffer> {
    if (!filename || !filename.toLowerCase().endsWith('.xlsx')) {
      return fileBuffer;
    }
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(fileBuffer as any);
    const sheet = workbook.worksheets[0];
    if (!sheet) {
      throw new BadRequestException('The uploaded XLSX file has no worksheets.');
    }
    const lines: string[] = [];
    sheet.eachRow((row) => {
      const vals = (row.values as any[]).slice(1).map((v) => {
        const str = v === null || v === undefined ? '' : String(v);
        return `"${str.replace(/"/g, '""')}"`;
      });
      lines.push(vals.join(','));
    });
    return Buffer.from(lines.join('\n'), 'utf8');
  }

  async previewCsvImport(fileBuffer: Buffer, orgId?: string, filename?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const csvBuffer = await this.normalizeUploadToCsvBuffer(fileBuffer, filename);
    const { rows, headers } = parseAndMapCsv(csvBuffer);

    if (rows.length === 0) {
      throw new BadRequestException('The uploaded CSV file is empty or missing valid headers.');
    }

    // Retrieve all active leads for this organization to cross-match duplicates in memory
    const existingLeads = await this.prisma.lead.findMany({
      where: {
        organizationId,
        deletedAt: null,
      },
      select: {
        id: true,
        businessName: true,
        normalizedEmail: true,
        normalizedDomain: true,
      },
    });

    const dbEmailMap = new Map<string, string>();
    const dbDomainMap = new Map<string, string>();

    for (const lead of existingLeads) {
      if (lead.normalizedEmail) dbEmailMap.set(lead.normalizedEmail, lead.id);
      if (lead.normalizedDomain) dbDomainMap.set(lead.normalizedDomain, lead.id);
    }

    const seenFileEmails = new Set<string>();
    const seenFileDomains = new Set<string>();

    const previewRows: ImportPreviewRowDto[] = [];
    let validCount = 0;
    let duplicateCount = 0;
    let invalidCount = 0;

    rows.forEach((row, index) => {
      const rowNumber = index + 2; // header is row 1
      const businessName = row.businessName?.trim();

      if (!businessName) {
        invalidCount++;
        previewRows.push({
          rowNumber,
          data: row,
          status: 'INVALID',
          reason: 'Missing Business Name (Organization column required)',
        });
        return;
      }

      // Check intra-file duplicate first
      const fileEmailDup = row.normalizedEmail && seenFileEmails.has(row.normalizedEmail);
      const fileDomainDup = row.normalizedDomain && seenFileDomains.has(row.normalizedDomain);

      if (fileEmailDup || fileDomainDup) {
        duplicateCount++;
        previewRows.push({
          rowNumber,
          data: row,
          status: 'DUPLICATE_FILE',
          reason: fileEmailDup
            ? `Duplicate email "${row.businessEmail}" appears multiple times in file`
            : `Duplicate website/domain "${row.normalizedDomain}" appears multiple times in file`,
          normalizedEmail: row.normalizedEmail,
          normalizedDomain: row.normalizedDomain,
        });
        return;
      }

      // Check DB duplicate
      const existingId =
        (row.normalizedEmail && dbEmailMap.get(row.normalizedEmail)) ||
        (row.normalizedDomain && dbDomainMap.get(row.normalizedDomain));

      if (existingId) {
        duplicateCount++;
        previewRows.push({
          rowNumber,
          data: row,
          status: 'DUPLICATE_DB',
          existingLeadId: existingId,
          reason: row.normalizedEmail && dbEmailMap.has(row.normalizedEmail)
            ? `Email "${row.businessEmail}" already exists in CRM`
            : `Website domain "${row.normalizedDomain}" already exists in CRM`,
          normalizedEmail: row.normalizedEmail,
          normalizedDomain: row.normalizedDomain,
        });
        return;
      }

      // Register into seen file sets
      if (row.normalizedEmail) seenFileEmails.add(row.normalizedEmail);
      if (row.normalizedDomain) seenFileDomains.add(row.normalizedDomain);

      validCount++;
      previewRows.push({
        rowNumber,
        data: row,
        status: 'NEW',
        normalizedEmail: row.normalizedEmail,
        normalizedDomain: row.normalizedDomain,
      });
    });

    return {
      totalRows: rows.length,
      validCount,
      duplicateCount,
      invalidCount,
      detectedHeaders: headers,
      rows: previewRows,
    };
  }

  async commitUploadedImport(
    fileBuffer: Buffer,
    filename: string,
    _mappingRaw: unknown,
    orgId: string,
    userId: string,
  ) {
    const preview = await this.previewCsvImport(fileBuffer, orgId, filename);
    const commitResult = await this.commitCsvImport(
      {
        duplicateStrategy: DuplicateStrategy.SKIP,
        rows: preview.rows as any,
      },
      orgId,
    );

    const log = await this.prisma.withWorkspace(orgId, (tx) =>
      tx.auditLog.create({
        data: {
          organizationId: orgId,
          userId,
          action: 'CSV_IMPORT_COMMITTED',
          entityType: 'LeadImport',
          entityId: 'import',
          metadata: {
            filename,
            totalRows: preview.rows.length,
            importedCount: commitResult.importedCount,
            skippedCount: commitResult.skippedCount,
            rejectedCount: commitResult.failedRows?.length ?? 0,
          },
        },
      }),
    );

    return {
      importId: log.id,
      imported: commitResult.importedCount,
      skipped: commitResult.skippedCount,
      rejected: commitResult.failedRows?.length ?? 0,
      totalRows: preview.rows.length,
    };
  }

  async commitCsvImport(dto: CommitImportDto, orgId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const { duplicateStrategy, rows } = dto;

    let importedCount = 0;
    let skippedCount = 0;
    let updatedCount = 0;
    const failedRows: { rowNumber: number; reason: string }[] = [];

    const newRowsToInsert: Prisma.LeadCreateManyInput[] = [];

    for (const item of rows) {
      if (item.status === 'INVALID') {
        skippedCount++;
        failedRows.push({ rowNumber: item.rowNumber, reason: item.reason || 'Invalid data' });
        continue;
      }

      if (item.status === 'DUPLICATE_FILE') {
        skippedCount++;
        continue;
      }

      if (item.status === 'DUPLICATE_DB') {
        if (duplicateStrategy === DuplicateStrategy.SKIP) {
          skippedCount++;
          continue;
        }

        if (duplicateStrategy === DuplicateStrategy.UPDATE_EMPTY && item.existingLeadId) {
          try {
            const existing = await this.prisma.lead.findFirst({
              where: { id: item.existingLeadId, organizationId, deletedAt: null },
            });
            if (existing) {
              const updates: Prisma.LeadUpdateInput = {};
              if (!existing.businessPhone && item.data.businessPhone)
                updates.businessPhone = item.data.businessPhone;
              if (!existing.website && item.data.website) {
                updates.website = item.data.website;
                updates.normalizedDomain = normalizeDomain(item.data.website);
              }
              if (!existing.facebookUrl && item.data.facebookUrl)
                updates.facebookUrl = item.data.facebookUrl;
              if (!existing.location && item.data.location)
                updates.location = item.data.location;
              if (!existing.businessCategory && item.data.businessCategory)
                updates.businessCategory = item.data.businessCategory;
              if (!existing.problem && item.data.problem)
                updates.problem = item.data.problem;

              if (Object.keys(updates).length > 0) {
                await this.prisma.lead.update({
                  where: { id: item.existingLeadId },
                  data: updates,
                });
                updatedCount++;
              } else {
                skippedCount++;
              }
            }
          } catch (e: any) {
            failedRows.push({
              rowNumber: item.rowNumber,
              reason: e?.message || 'Update failed',
            });
          }
          continue;
        }
      }

      if (item.status === 'NEW') {
        newRowsToInsert.push({
          organizationId,
          businessName: item.data.businessName,
          businessEmail: item.data.businessEmail || null,
          website: item.data.website || null,
          facebookUrl: item.data.facebookUrl || null,
          businessPhone: item.data.businessPhone || null,
          businessCategory: item.data.businessCategory || null,
          location: item.data.location || null,
          problem: item.data.problem || null,
          normalizedEmail: item.normalizedEmail || normalizeEmail(item.data.businessEmail),
          normalizedDomain: item.normalizedDomain || normalizeDomain(item.data.website, item.data.businessEmail),
          normalizedBusinessName: normalizeBusinessName(item.data.businessName),
          status: 'NEW',
          sourceName: 'CSV Import',
        });
      }
    }

    if (newRowsToInsert.length > 0) {
      const batchResult = await this.prisma.lead.createMany({
        data: newRowsToInsert,
        skipDuplicates: true,
      });
      importedCount = batchResult.count;
    }

    return {
      importedCount,
      skippedCount,
      updatedCount,
      failedRows,
    };
  }

  // --- Kanban Stage Transitions & Timeline Activities ---

  async updateStage(id: string, dto: UpdateLeadStageDto, orgId?: string) {
    const lead = await this.findOne(id, orgId);
    const oldStatus = lead.status;
    const newStatus = dto.status;

    if (oldStatus === newStatus) {
      return lead;
    }

    const updated = await this.prisma.lead.update({
      where: { id },
      data: { status: newStatus },
    });

    // Automatically record stage change in timeline activity (Twenty CRM pattern)
    await this.prisma.leadActivity.create({
      data: {
        leadId: id,
        type: 'STAGE_CHANGE',
        title: `Moved from ${oldStatus} to ${newStatus}`,
        content: `Stage transitioned from ${oldStatus} to ${newStatus} in pipeline.`,
        metadata: { oldStatus, newStatus },
      },
    });

    return updated;
  }

  async getActivities(leadId: string, orgId?: string) {
    await this.findOne(leadId, orgId);

    return this.prisma.leadActivity.findMany({
      where: { leadId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createActivity(leadId: string, dto: CreateLeadActivityDto, orgId?: string) {
    await this.findOne(leadId, orgId);

    return this.prisma.leadActivity.create({
      data: {
        leadId,
        type: dto.type,
        title: dto.title,
        content: dto.content,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      },
    });
  }

  async toggleActivityComplete(activityId: string, orgId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const activity = await this.prisma.leadActivity.findFirst({
      where: {
        id: activityId,
        lead: { organizationId, deletedAt: null },
      },
    });

    if (!activity) {
      throw new NotFoundException(`Activity with ID "${activityId}" not found`);
    }

    return this.prisma.leadActivity.update({
      where: { id: activityId },
      data: { isCompleted: !activity.isCompleted },
    });
  }

  async getFilterOptions(orgId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);

    const leads = await this.prisma.lead.findMany({
      where: { organizationId, deletedAt: null },
      select: { businessCategory: true, location: true },
    });

    const categories = Array.from(
      new Set(leads.map((l) => l.businessCategory).filter((c): c is string => Boolean(c && c.trim())))
    ).sort();

    const locations = Array.from(
      new Set(leads.map((l) => l.location).filter((loc): loc is string => Boolean(loc && loc.trim())))
    ).sort();

    return { categories, locations };
  }

  async bulkUpdateStatus(dto: { leadIds: string[]; status: LeadStatus }, orgId?: string, userId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const { leadIds, status } = dto;

    if (!leadIds || leadIds.length === 0) {
      return { updatedCount: 0 };
    }

    const updated = await this.prisma.withWorkspace(organizationId, async (tx) => {
      const ownedLeads = await tx.lead.findMany({
        where: {
          id: { in: leadIds },
          organizationId,
          deletedAt: null,
        },
        select: { id: true },
      });

      const ownedIds = ownedLeads.map((l) => l.id);
      if (ownedIds.length === 0) {
        return { count: 0 };
      }

      const res = await tx.lead.updateMany({
        where: {
          id: { in: ownedIds },
          organizationId,
          deletedAt: null,
        },
        data: { status },
      });

      await tx.leadActivity.createMany({
        data: ownedIds.map((id) => ({
          leadId: id,
          type: 'STAGE_CHANGE',
          title: `Bulk updated to ${status}`,
          content: `Stage updated to ${status} via bulk action bar.`,
          metadata: { newStatus: status, bulk: true },
        })),
      });

      return res;
    });

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'LEADS_BULK_STATUS_UPDATED',
      entityType: 'Lead',
      entityId: 'bulk',
      metadata: { updatedCount: updated.count, status },
    });

    await this.mlService?.autoRetrainAndPredict(organizationId).catch(() => null);

    return { updatedCount: updated.count };
  }

  async bulkRemove(dto: { leadIds: string[] }, orgId?: string, userId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const { leadIds } = dto;

    if (!leadIds || leadIds.length === 0) {
      return { deletedCount: 0 };
    }

    const res = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.updateMany({
        where: {
          id: { in: leadIds },
          organizationId,
          deletedAt: null,
        },
        data: {
          deletedAt: new Date(),
          isArchived: true,
        },
      }),
    );

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'LEADS_BULK_DELETED',
      entityType: 'Lead',
      entityId: 'bulk',
      metadata: { deletedCount: res.count },
    });

    return { deletedCount: res.count };
  }

  async exportCsv(
    query: QueryLeadsDto,
    leadIds?: string[],
    orgId?: string,
    userId?: string,
  ): Promise<string> {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);

    const where: Prisma.LeadWhereInput = {
      organizationId,
      deletedAt: null,
      isArchived: false,
    };

    if (leadIds && leadIds.length > 0) {
      where.id = { in: leadIds };
    } else {
      if (query.status) where.status = query.status;
      if (query.category && query.category !== 'ALL') where.businessCategory = query.category;
      if (query.location && query.location !== 'ALL') where.location = query.location;
      if (query.hasEmail === 'true') where.businessEmail = { not: null };
      else if (query.hasEmail === 'false') where.businessEmail = null;
      if (query.hasWebsite === 'true') where.website = { not: null };
      else if (query.hasWebsite === 'false') where.website = null;
      if (query.search && query.search.trim()) {
        const s = query.search.trim();
        where.OR = [
          { businessName: { contains: s, mode: 'insensitive' } },
          { businessEmail: { contains: s, mode: 'insensitive' } },
          { location: { contains: s, mode: 'insensitive' } },
          { businessCategory: { contains: s, mode: 'insensitive' } },
        ];
      }
    }

    const leads = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 2000,
      }),
    );

    const headers = [
      'Organization',
      'Email',
      'Website',
      'Facebook',
      'Phone',
      'Category',
      'Location',
      'Status',
      'Problem',
    ];

    const escapeCsv = (str?: string | null) => {
      if (!str) return '""';
      const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      const clean = neutralized.replace(/"/g, '""');
      return `"${clean}"`;
    };

    const rows = leads.map((l) => [
      escapeCsv(l.businessName),
      escapeCsv(l.businessEmail),
      escapeCsv(l.website),
      escapeCsv(l.facebookUrl),
      escapeCsv(l.businessPhone),
      escapeCsv(l.businessCategory),
      escapeCsv(l.location),
      escapeCsv(l.status),
      escapeCsv(l.problem),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'LEADS_EXPORTED',
      entityType: 'Lead',
      entityId: 'export',
      metadata: { rowCount: leads.length },
    });

    return `\uFEFF${csvContent}`; // UTF-8 BOM for Excel
  }

  async getStats(orgId?: string, role?: UserRole) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const data = await this.prisma.withWorkspace(organizationId, async (tx) => {
      const baseWhere: Prisma.LeadWhereInput = {
        organizationId,
        deletedAt: null,
        isArchived: false,
      };
      const [
        totalLeads,
        leadsWithEmail,
        leadsWithPhone,
        leadsWithWebsite,
        recentLeads,
      ] = await Promise.all([
        tx.lead.count({ where: baseWhere }),
        tx.lead.count({ where: { ...baseWhere, businessEmail: { not: null } } }),
        tx.lead.count({ where: { ...baseWhere, businessPhone: { not: null } } }),
        tx.lead.count({ where: { ...baseWhere, website: { not: null } } }),
        tx.lead.findMany({
          where: baseWhere,
          orderBy: { createdAt: 'desc' },
          take: 8,
        }),
      ]);

      return {
        totalLeads,
        leadsWithEmail,
        leadsWithPhone,
        leadsWithWebsite,
        recentLeads,
      };
    });

    const safeRecent =
      role === UserRole.VIEWER
        ? data.recentLeads.map((lead) => ({
            ...lead,
            businessEmail: maskEmailAddress(lead.businessEmail),
            normalizedEmail: maskEmailAddress(lead.normalizedEmail),
            emailSuggestion: null,
          }))
        : data.recentLeads;

    return {
      ...data,
      recentLeads: safeRecent,
    };
  }

  async exportXlsx(
    query: QueryLeadsDto,
    leadIds?: string[],
    orgId?: string,
    userId?: string,
  ): Promise<Buffer> {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const where: Prisma.LeadWhereInput = {
      organizationId,
      deletedAt: null,
      isArchived: false,
    };

    if (leadIds && leadIds.length > 0) {
      where.id = { in: leadIds };
    } else {
      if (query.status) where.status = query.status;
      if (query.category && query.category !== 'ALL') where.businessCategory = query.category;
      if (query.location && query.location !== 'ALL') where.location = query.location;
      if (query.hasEmail === 'true') where.businessEmail = { not: null };
      else if (query.hasEmail === 'false') where.businessEmail = null;
      if (query.hasWebsite === 'true') where.website = { not: null };
      else if (query.hasWebsite === 'false') where.website = null;
      if (query.search && query.search.trim()) {
        const s = query.search.trim();
        where.OR = [
          { businessName: { contains: s, mode: 'insensitive' } },
          { businessEmail: { contains: s, mode: 'insensitive' } },
          { location: { contains: s, mode: 'insensitive' } },
          { businessCategory: { contains: s, mode: 'insensitive' } },
        ];
      }
    }

    const leads = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 2000,
      }),
    );

    const { buffer } = await generateLeadsXlsxBuffer({ leads });

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'LEADS_EXPORTED_XLSX',
      entityType: 'Lead',
      entityId: 'export',
      metadata: { rowCount: leads.length },
    });

    return buffer;
  }

  async validateLeadEmails(
    organizationId: string,
    leadIds: string[],
    userId?: string,
  ) {
    const leads = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.findMany({
        where: {
          organizationId,
          id: { in: leadIds },
          deletedAt: null,
          businessEmail: { not: null },
        },
        select: { id: true, businessEmail: true },
      }),
    );

    const summary = { VALID: 0, INVALID: 0, RISKY: 0, UNKNOWN: 0 };
    const analyzer = this.emailAnalyzer ?? new EmailAnalyzerService(this.prisma);

    for (const lead of leads) {
      if (!lead.businessEmail) continue;
      const result = await analyzer.analyzeEmailAddress(lead.businessEmail);
      summary[result.status] += 1;

      await this.prisma.withWorkspace(organizationId, (tx) =>
        tx.lead.updateMany({
          where: { id: lead.id, organizationId },
          data: {
            emailStatus: result.status,
            verificationStatus: result.status as unknown as VerificationStatus,
            emailReasonCode: result.reasonCode,
            emailSuggestion: result.suggestedCorrection,
            emailCheckedAt: result.checkedAt,
          },
        }),
      );
    }

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'LEADS_EMAILS_VALIDATED',
      entityType: 'Lead',
      entityId: 'validate-emails',
      metadata: { checked: leads.length, summary },
    });

    return { checked: leads.length, summary };
  }

  async generateIcebreakers(
    organizationId: string,
    input: { leadIds?: string[]; batchTag?: string; limit?: number },
  ) {
    const limit = Math.min(input.limit || 15, 25);
    const leads = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.findMany({
        where: {
          organizationId,
          deletedAt: null,
          ...(input.leadIds?.length ? { id: { in: input.leadIds } } : {}),
          ...(input.batchTag ? { sourceReference: input.batchTag } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
    );

    const geminiKey =
      (await this.integrations?.resolveSecret(organizationId, 'GEMINI_API_KEY')) ??
      process.env.GEMINI_API_KEY?.trim() ??
      null;

    let updated = 0;
    for (const lead of leads) {
      const sources = ((lead.fieldSources ?? {}) as Record<string, any>) || {};
      const tech = Array.isArray(sources.deepCrawl?.techStack)
        ? sources.deepCrawl.techStack.join(', ')
        : '';
      let icebreaker = !lead.website
        ? `Noticed ${lead.businessName} in ${lead.location || 'your area'} has strong local presence without a dedicated booking website yet.`
        : `Checked out ${lead.businessName}'s site${tech ? ` (${tech})` : ''} and spotted a quick conversion win for ${lead.businessCategory || 'your customers'}.`;

      if (geminiKey) {
        try {
          const geminiRes = await callGeminiGenerateContent({
            apiKey: geminiKey,
            prompt: `Write ONE short, natural B2B cold-email opening sentence (max 22 words, no quotes) for "${lead.businessName}" (${lead.businessCategory || 'Local Business'} in ${lead.location || 'their city'}). Website: ${lead.website || 'None'}. Tech: ${tech || 'Unknown'}.`,
            temperature: 0.4,
            maxOutputTokens: 60,
          });
          if (geminiRes.ok && geminiRes.text.length > 10) {
            icebreaker = geminiRes.text.replace(/^["']|["']$/g, '');
          }
        } catch {
          // keep deterministic fallback
        }
      }

      await this.prisma.withWorkspace(organizationId, (tx) =>
        tx.lead.updateMany({
          where: { id: lead.id, organizationId },
          data: {
            aiSummary: icebreaker,
            fieldSources: { ...sources, icebreaker } as Prisma.InputJsonValue,
          },
        }),
      );
      updated++;
    }

    return { updated };
  }

  async pushLeadsToGoogleSheets(organizationId: string, filters: any) {
    const webhookUrl =
      (await this.integrations?.resolveSecret(organizationId, 'GOOGLE_SHEETS_WEBHOOK_URL')) ??
      process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim() ??
      null;

    if (!webhookUrl) {
      throw new BadRequestException(
        'GOOGLE_SHEETS_WEBHOOK_URL is not configured in Settings -> API Key Vault.',
      );
    }

    const proExporter = this.proExportService ?? new ProExportService(this.prisma);
    const leads = await proExporter.queryFilteredLeads(organizationId, filters);
    const rows = leads.map((l) => {
      const socials = ((l.socialLinks ?? {}) as Record<string, string>) || {};
      const sources = ((l.fieldSources ?? {}) as Record<string, any>) || {};
      return {
        companyName: l.businessName,
        email: l.businessEmail || '',
        phone: l.businessPhone || '',
        whatsapp: socials.whatsapp || '',
        website: l.website || '',
        niche: l.businessCategory || '',
        location: l.location || '',
        techStack: Array.isArray(sources.deepCrawl?.techStack)
          ? sources.deepCrawl.techStack.join(', ')
          : '',
        icebreaker: sources.icebreaker || l.aiSummary || '',
        batchTag: l.sourceReference || '',
      };
    });

    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows }),
    });
    if (!res.ok) {
      throw new BadRequestException(`Google Sheets webhook failed with HTTP ${res.status}`);
    }

    return { pushed: rows.length };
  }

  async startNewSession(orgId?: string, userId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const result = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.updateMany({
        where: { organizationId, deletedAt: null, isArchived: false },
        data: { isArchived: true },
      }),
    );

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'LEADS_NEW_SESSION_STARTED',
      entityType: 'Lead',
      entityId: 'session',
      metadata: { archivedCount: result.count },
    });

    return {
      archivedCount: result.count,
      message: 'New session started successfully',
    };
  }
}
