import { Module } from '@nestjs/common';
import { WebsiteAuditService } from './website-audit.service';
import { WebsiteAuditController } from './website-audit.controller';

@Module({
  controllers: [WebsiteAuditController],
  providers: [WebsiteAuditService],
  exports: [WebsiteAuditService],
})
export class WebsiteAuditModule {}
