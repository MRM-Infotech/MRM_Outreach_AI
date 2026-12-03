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
import { SUPPORTED_EXPORT_FIELDS } from '../leads/services/xlsx-export.service';
<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> 683c99d (Add BullMQ workers for XLSX exports and approved v1.1 agent runs)
import {
  resolveWorkspaceExportDir,
  STORAGE_EXPORTS_BASE_DIR,
} from '../../workers/v11.workers';
<<<<<<< HEAD
=======
>>>>>>> 8f2b2ac (feat(v1.1): add RLS hardening, 4-state email validation, XLSX export, bounded prompt agent, and deliverability guard)
=======
>>>>>>> 683c99d (Add BullMQ workers for XLSX exports and approved v1.1 agent runs)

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
<<<<<<< HEAD
<<<<<<< HEAD
  private readonly exportBaseDir = STORAGE_EXPORTS_BASE_DIR;
=======
  private readonly exportBaseDir = path.resolve(process.cwd(), 'tmp', 'exports');
>>>>>>> 8f2b2ac (feat(v1.1): add RLS hardening, 4-state email validation, XLSX export, bounded prompt agent, and deliverability guard)
=======
  private readonly exportBaseDir = STORAGE_EXPORTS_BASE_DIR;
>>>>>>> 683c99d (Add BullMQ workers for XLSX exports and approved v1.1 agent runs)

  constructor(
    private readonly prisma: PrismaService,
    private readonly queueService: QueueService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  getWorkspaceExportDir(organizationId: string): string {
<<<<<<< HEAD
<<<<<<< HEAD
    try {
      return resolveWorkspaceExportDir(organizationId);
    } catch {
      throw new BadRequestException('Invalid workspace export directory');
    }
=======
    const safeOrg = organizationId.replace(/[^a-zA-Z0-9_-]/g, '');
    const resolved = path.resolve(this.exportBaseDir, safeOrg);
    if (!resolved.startsWith(this.exportBaseDir + path.sep)) {
      throw new BadRequestException('Invalid workspace export directory');
    }
    return resolved;
>>>>>>> 8f2b2ac (feat(v1.1): add RLS hardening, 4-state email validation, XLSX export, bounded prompt agent, and deliverability guard)
=======
    try {
      return resolveWorkspaceExportDir(organizationId);
    } catch {
      throw new BadRequestException('Invalid workspace export directory');
    }
>>>>>>> 683c99d (Add BullMQ workers for XLSX exports and approved v1.1 agent runs)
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

    await this.queueService.enqueueExportJob({
      organizationId,
      exportId: job.id,
    });

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'XLSX_EXPORT_REQUESTED',
      entityType: 'ExportJob',
      entityId: job.id,
      metadata: { templateId: dto.templateId || null },
    });

    return {
      exportId: job.id,
      status: job.status,
      downloadUrl: `/api/exports/${job.id}/download?token=${rawToken}`,
    };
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
