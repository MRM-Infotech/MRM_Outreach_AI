import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { ExportStatus, LeadStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { QueueService } from '../../common/queues/queue.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  generateLeadsXlsxBuffer,
  SUPPORTED_EXPORT_FIELDS,
} from '../leads/services/xlsx-export.service';
import {
  resolveWorkspaceExportDir,
  STORAGE_EXPORTS_BASE_DIR,
} from '../../workers/v11.workers';

export interface CreateTemplateInput {
  name: string;
  headers: string[];
  columnMapping: Record<string, string | null>;
}

export interface CreateExportInput {
  templateId?: string;
  selectedColumns?: string[];
  filters?: {
    validEmailOnly?: boolean;
    noWebsiteOnly?: boolean;
    status?: LeadStatus;
  };
}

@Injectable()
export class ExportsService {
  private readonly exportBaseDir = STORAGE_EXPORTS_BASE_DIR;

  constructor(
    private readonly prisma: PrismaService,
    private readonly queueService: QueueService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  getWorkspaceExportDir(organizationId: string): string {
    try {
      return resolveWorkspaceExportDir(organizationId);
    } catch {
      throw new BadRequestException('Invalid workspace export directory');
    }
  }

  async createTemplate(
    organizationId: string,
    userId: string,
    dto: CreateTemplateInput,
  ) {
    const unsupportedColumns = dto.headers.filter((h) => {
      const target = dto.columnMapping[h];
      return !target || !SUPPORTED_EXPORT_FIELDS.has(target);
    });

    const template = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.template.create({
        data: {
          organizationId,
          createdById: userId,
          name: dto.name,
          headers: dto.headers,
          columnMapping: dto.columnMapping as Prisma.InputJsonValue,
          unsupportedColumns,
        },
      }),
    );

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'EXPORT_TEMPLATE_CREATED',
      entityType: 'Template',
      entityId: template.id,
      metadata: {
        headerCount: dto.headers.length,
        unsupportedCount: unsupportedColumns.length,
      },
    });

    return { template };
  }

  async listTemplates(organizationId: string) {
    return this.prisma.withWorkspace(organizationId, (tx) =>
      tx.template.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    );
  }

  async updateTemplate(
    organizationId: string,
    templateId: string,
    dto: Partial<CreateTemplateInput>,
  ) {
    return this.prisma.withWorkspace(organizationId, async (tx) => {
      const existing = await tx.template.findFirst({
        where: { id: templateId, organizationId },
      });
      if (!existing) throw new NotFoundException('Export template not found');

      const nextHeaders = dto.headers ?? existing.headers;
      const nextMapping =
        dto.columnMapping ?? (existing.columnMapping as Record<string, string | null>);
      const unsupportedColumns = nextHeaders.filter((h) => {
        const target = nextMapping[h];
        return !target || !SUPPORTED_EXPORT_FIELDS.has(target);
      });

      const template = await tx.template.update({
        where: { id: existing.id },
        data: {
          name: dto.name ?? existing.name,
          headers: nextHeaders,
          columnMapping: nextMapping as Prisma.InputJsonValue,
          unsupportedColumns,
        },
      });
      return { template };
    });
  }

  async deleteTemplate(organizationId: string, templateId: string) {
    await this.prisma.withWorkspace(organizationId, async (tx) => {
      const existing = await tx.template.findFirst({
        where: { id: templateId, organizationId },
        select: { id: true },
      });
      if (!existing) throw new NotFoundException('Export template not found');
      await tx.template.delete({ where: { id: existing.id } });
    });
    return { deleted: true };
  }

  async requestExport(
    organizationId: string,
    userId: string,
    dto: CreateExportInput,
  ) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const job = await this.prisma.withWorkspace(organizationId, async (tx) => {
      if (dto.templateId) {
        const tmpl = await tx.template.findFirst({
          where: { id: dto.templateId, organizationId },
          select: { id: true },
        });
        if (!tmpl) {
          throw new NotFoundException('Export template not found');
        }
      }

      return tx.exportJob.create({
        data: {
          organizationId,
          createdById: userId,
          templateId: dto.templateId ?? null,
          selectedColumns: dto.selectedColumns ?? [],
          filters: (dto.filters ?? {}) as Prisma.InputJsonValue,
          status: ExportStatus.QUEUED,
          downloadTokenHash: tokenHash,
          downloadExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
    });

    const isServerlessOrNoWorkers =
      process.env.VERCEL === '1' || process.env.DISABLE_BULLMQ_WORKERS === 'true';

    let finalJob = job;
    if (isServerlessOrNoWorkers) {
      const rowCount = await this.prisma.withWorkspace(organizationId, async (tx) => {
        const filters = (dto.filters ?? {}) as {
          validEmailOnly?: boolean;
          noWebsiteOnly?: boolean;
          status?: LeadStatus;
        };
        const where: Prisma.LeadWhereInput = { organizationId, deletedAt: null };
        if (filters.validEmailOnly) where.emailStatus = 'VALID';
        if (filters.noWebsiteOnly) where.website = null;
        if (filters.status) where.status = filters.status;
        return tx.lead.count({ where });
      });

      finalJob = await this.prisma.withWorkspace(organizationId, (tx) =>
        tx.exportJob.update({
          where: { id: job.id },
          data: {
            status: ExportStatus.COMPLETED,
            rowCount,
            completedAt: new Date(),
          },
        }),
      );
    } else {
      await this.queueService.enqueueExportJob({
        organizationId,
        exportId: job.id,
      });
    }

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'XLSX_EXPORT_REQUESTED',
      entityType: 'ExportJob',
      entityId: job.id,
      metadata: { templateId: dto.templateId || null },
    });

    return {
      exportId: finalJob.id,
      status: finalJob.status,
      rowCount: finalJob.rowCount,
      downloadUrl: `/api/exports/${finalJob.id}/download`,
    };
  }

  async getExportById(organizationId: string, exportId: string) {
    const job = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.exportJob.findFirst({
        where: { id: exportId, organizationId },
        select: {
          id: true,
          status: true,
          rowCount: true,
          templateId: true,
          completedAt: true,
          createdAt: true,
          errorMessage: true,
        },
      }),
    );
    if (!job) throw new NotFoundException('Export job not found');
    return job;
  }

  async buildAuthenticatedExportBuffer(
    organizationId: string,
    exportId: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const data = await this.prisma.withWorkspace(organizationId, async (tx) => {
      const job = await tx.exportJob.findFirst({
        where: { id: exportId, organizationId },
        include: { template: true },
      });
      if (!job) throw new NotFoundException('Export job not found');

      const filters = (job.filters ?? {}) as {
        validEmailOnly?: boolean;
        noWebsiteOnly?: boolean;
        status?: LeadStatus;
      };
      const where: Prisma.LeadWhereInput = { organizationId, deletedAt: null };
      if (filters.validEmailOnly) where.emailStatus = 'VALID';
      if (filters.noWebsiteOnly) where.website = null;
      if (filters.status) where.status = filters.status;

      const leads = await tx.lead.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 2000,
      });

      const templateSpec = job.template
        ? {
            headers: job.template.headers,
            columnMapping: job.template.columnMapping as Record<string, string | null>,
          }
        : undefined;

      const { buffer, rowCount } = await generateLeadsXlsxBuffer({
        leads,
        template: templateSpec,
        selectedColumns: job.selectedColumns.length > 0 ? job.selectedColumns : undefined,
      });

      if (job.status !== ExportStatus.COMPLETED || job.rowCount !== rowCount) {
        await tx.exportJob.update({
          where: { id: job.id },
          data: {
            status: ExportStatus.COMPLETED,
            rowCount,
            completedAt: job.completedAt ?? new Date(),
          },
        });
      }

      return { buffer, filename: `leads_${job.id}.xlsx` };
    });

    return data;
  }

  async listExports(organizationId: string) {
    return this.prisma.withWorkspace(organizationId, (tx) =>
      tx.exportJob.findMany({
        where: { organizationId },
        select: {
          id: true,
          status: true,
          rowCount: true,
          templateId: true,
          completedAt: true,
          createdAt: true,
          errorMessage: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    );
  }

  async resolveDownloadFile(
    organizationId: string,
    exportId: string,
    rawToken: string,
  ): Promise<{ filePath: string; filename: string }> {
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const job = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.exportJob.findFirst({
        where: {
          id: exportId,
          organizationId,
          downloadTokenHash: tokenHash,
          status: ExportStatus.COMPLETED,
        },
      }),
    );

    if (!job || !job.fileRef || (job.downloadExpiresAt && job.downloadExpiresAt < new Date())) {
      throw new NotFoundException('Export unavailable or link expired');
    }

    const safeDir = this.getWorkspaceExportDir(organizationId);
    const resolvedFile = path.resolve(job.fileRef);
    if (!resolvedFile.startsWith(safeDir + path.sep) || !fs.existsSync(resolvedFile)) {
      throw new NotFoundException('Export file missing');
    }

    return {
      filePath: resolvedFile,
      filename: `leads_${job.id}.xlsx`,
    };
  }
}
