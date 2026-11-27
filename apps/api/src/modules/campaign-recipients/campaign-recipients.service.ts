import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class CampaignRecipientsService {
  private readonly logger = new Logger(CampaignRecipientsService.name);

  constructor(protected readonly prisma: PrismaService) {}
}
