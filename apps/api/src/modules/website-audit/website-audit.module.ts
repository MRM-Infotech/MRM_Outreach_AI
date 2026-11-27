import { Module } from '@nestjs/common';
import { WebsiteAuditService } from './website-audit.service';
import { WebsiteAuditController } from './website-audit.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [WebsiteAuditController],
  providers: [WebsiteAuditService],
  exports: [WebsiteAuditService],
})
export class WebsiteAuditModule {}
