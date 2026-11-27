import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class EmailSendingWorker {
  private readonly logger = new Logger(EmailSendingWorker.name);

  constructor(private readonly prisma: PrismaService) {}

  async processJob(jobId: string): Promise<void> {
    this.logger.log(`Processing email sending job: ${jobId}`);
  }
}
