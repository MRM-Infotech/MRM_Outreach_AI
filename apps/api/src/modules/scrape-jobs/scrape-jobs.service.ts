import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { QueueService } from '../../common/queues/queue.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateScrapeJobDto } from './dto/scrape-job.dto';

@Injectable()
export class ScrapeJobsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queueService: QueueService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async create(
    organizationId: string,
    userId: string,
    idempotencyKey: string | undefined,
    dto: CreateScrapeJobDto,
  ) {
    const cleanKey = idempotencyKey?.trim();
    if (!cleanKey || cleanKey.length < 8 || cleanKey.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(cleanKey)) {
      throw new BadRequestException(
        'Valid X-Idempotency-Key header (8-128 alphanumeric, dash, or underscore characters) is required',
      );
    }

    const { job, created } = await this.prisma.withWorkspace(organizationId, async (tx) => {
      const existing = await tx.scrapeJob.findFirst({
        where: {
          organizationId,
          idempotencyKey: cleanKey,
        },
      });

      if (existing) {
        return { job: existing, created: false };
      }

      const createdJob = await tx.scrapeJob.create({
        data: {
          organizationId,
          idempotencyKey: cleanKey,
          targetUrl: dto.targetUrls[0],
          targetUrls: dto.targetUrls,
          status: 'PENDING',
        },
      });

      return { job: createdJob, created: true };
    });

    if (!created) {
      return { idempotent: true, job };
    }

    await this.queueService.enqueueScrapeJob({
      organizationId,
      scrapeJobId: job.id,
      targetUrls: dto.targetUrls,
      enqueueEnrichment: dto.enqueueEnrichment,
    });

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'SCRAPE_JOB_CREATED',
      entityType: 'ScrapeJob',
      entityId: job.id,
      metadata: {
        urlCount: dto.targetUrls.length,
        enqueueEnrichment: Boolean(dto.enqueueEnrichment),
      },
    });

    return { idempotent: false, job };
  }

  async findAll(organizationId: string) {
    return this.prisma.withWorkspace(organizationId, (tx) =>
      tx.scrapeJob.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    );
  }

  async findOne(id: string, organizationId: string) {
    const job = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.scrapeJob.findFirst({
        where: { id, organizationId },
      }),
    );

    if (!job) {
      throw new NotFoundException(`Scrape job with ID "${id}" not found`);
    }

    return job;
  }
}
