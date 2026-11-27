import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class EmailEventsWorker {
  private readonly logger = new Logger(EmailEventsWorker.name);

  constructor(private readonly prisma: PrismaService) {}

  async processJob(jobId: string): Promise<void> {
    this.logger.log(`Processing email event job: ${jobId}`);
  }
}
