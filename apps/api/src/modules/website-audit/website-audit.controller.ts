import { Controller, Post, Get, Param, Headers } from '@nestjs/common';
import { WebsiteAuditService } from './website-audit.service';

@Controller('website-audit')
export class WebsiteAuditController {
  constructor(private readonly websiteAuditService: WebsiteAuditService) {}

  @Post('lead/:leadId')
  async auditLead(
    @Param('leadId') leadId: string,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.websiteAuditService.auditLead(leadId, orgId);
  }

  @Get('lead/:leadId')
  async getLatestAudit(@Param('leadId') leadId: string) {
    return this.websiteAuditService.getLatestAudit(leadId);
  }
}
