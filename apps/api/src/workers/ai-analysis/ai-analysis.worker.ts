import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class AiAnalysisWorker {
  private readonly logger = new Logger(AiAnalysisWorker.name);

  constructor(private readonly prisma: PrismaService) {}

  async processJob(jobId: string): Promise<void> {
    this.logger.log(`Processing AI analysis job: ${jobId}`);
  }
}
