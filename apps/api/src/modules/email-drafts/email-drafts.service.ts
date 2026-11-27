import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class EmailDraftsService {
  private readonly logger = new Logger(EmailDraftsService.name);

  constructor(protected readonly prisma: PrismaService) {}
}
