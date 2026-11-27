import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class SendingAccountsService {
  private readonly logger = new Logger(SendingAccountsService.name);

  constructor(protected readonly prisma: PrismaService) {}
}
