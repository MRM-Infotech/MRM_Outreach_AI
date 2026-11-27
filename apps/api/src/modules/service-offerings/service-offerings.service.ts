import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class ServiceOfferingsService {
  private readonly logger = new Logger(ServiceOfferingsService.name);

  constructor(protected readonly prisma: PrismaService) {}
}
