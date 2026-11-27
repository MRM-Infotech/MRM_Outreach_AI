import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class LeadProcessingWorker {
  private readonly logger = new Logger(LeadProcessingWorker.name);

  constructor(private readonly prisma: PrismaService) {}

  async processJob(jobId: string): Promise<void> {
    this.logger.log(`Processing lead job: ${jobId}`);
  }
}
