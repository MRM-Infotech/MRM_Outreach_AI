import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { ExportStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { QUEUE_NAMES, QueueService } from '../../common/queues/queue.service';
import { ExportsService } from './exports.service';
import {
  ExportTemplateSpec,
  generateLeadsXlsx,
} from '../leads/services/xlsx-export.service';

interface ExportJobPayload {
  organizationId: string;
  exportId: string;
}

@Injectable()
export class ExportsProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ExportsProcessor.name);
  private worker: Worker<ExportJobPayload> | null = null;
  private conn: IORedis | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly queueService: QueueService,
    private readonly exportsService: ExportsService,
  ) {}

  onModuleInit() {
    if (process.env.DISABLE_BULLMQ_WORKERS === 'true') {
      return;
    }

    this.conn = this.queueService.createRedisConnection();
    this.worker = new Worker<ExportJobPayload>(
      QUEUE_NAMES.EXPORT_JOBS,
      async (job) => this.handleExportJob(job),
      {
        connection: this.conn as any,
        concurrency: 2,
      },
    );
    this.worker.on('error', (err) => {
      this.logger.warn(`Export worker error: ${err?.message || 'unknown'}`);
    });
  }

  async onModuleDestroy() {
    await this.worker?.close().catch(() => undefined);
    await this.conn?.quit().catch(() => undefined);
  }

  async handleExportJob(job: Job<ExportJobPayload>) {
    const { organizationId, exportId } = job.data;

    try {
      const { exportJob, template, leads } = await this.prisma.withWorkspace(
        organizationId,
        async (tx) => {
          const found = await tx.exportJob.findFirst({
            where: { id: exportId, organizationId },
            include: { template: true },
          });

          if (!found) {
            throw new Error('ExportJob not found');
          }

          await tx.exportJob.updateMany({
            where: { id: exportId, organizationId },
            data: { status: ExportStatus.PROCESSING },
          });

          const filters = (found.filters ?? {}) as Record<string, any>;
          const where: Prisma.LeadWhereInput = {
            organizationId,
            deletedAt: null,
          };

          if (filters.validEmailOnly) {
            where.emailStatus = 'VALID';
          }
          if (filters.noWebsiteOnly) {
            where.website = null;
          }
          if (filters.status) {
            where.status = filters.status;
          }

          const matchedLeads = await tx.lead.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            take: 5000,
          });

          return {
            exportJob: found,
            template: found.template,
            leads: matchedLeads,
          };
        },
      );

      const templateSpec: ExportTemplateSpec | undefined = template
        ? {
            headers: template.headers,
            columnMapping: (template.columnMapping ?? {}) as Record<string, string | null>,
          }
        : undefined;

      const exportDir = this.exportsService.getWorkspaceExportDir(organizationId);
      const result = await generateLeadsXlsx({
        exportDir,
        exportId: exportJob.id,
        leads,
        template: templateSpec,
        selectedColumns: exportJob.selectedColumns,
      });

      await this.prisma.withWorkspace(organizationId, (tx) =>
        tx.exportJob.updateMany({
          where: { id: exportId, organizationId },
          data: {
            status: ExportStatus.COMPLETED,
            rowCount: result.rowCount,
            fileRef: result.filePath,
            completedAt: new Date(),
          },
        }),
      );
    } catch (err: any) {
      await this.prisma.withWorkspace(organizationId, (tx) =>
        tx.exportJob.updateMany({
          where: { id: exportId, organizationId },
          data: {
            status: ExportStatus.FAILED,
            errorMessage: err?.name ? `Export failed (${err.name})` : 'Export failed',
          },
        }),
      );
      throw err;
    }
  }
}
