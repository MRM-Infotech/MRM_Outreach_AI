import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class WebsiteAuditWorker {
  private readonly logger = new Logger(WebsiteAuditWorker.name);

  constructor(private readonly prisma: PrismaService) {}

  async processJob(jobId: string): Promise<void> {
    this.logger.log(`Processing website audit job: ${jobId}`);
  }
}
