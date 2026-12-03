import { Controller, Post, Get, Param } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { WebsiteAuditService } from './website-audit.service';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('website-audit')
export class WebsiteAuditController {
  constructor(private readonly websiteAuditService: WebsiteAuditService) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('lead/:leadId')
  async auditLead(
    @Param('leadId') leadId: string,
    @CurrentOrg() orgId: string,
  ) {
    return this.websiteAuditService.auditLead(leadId, orgId);
  }

  @Get('lead/:leadId')
  async getLatestAudit(
    @Param('leadId') leadId: string,
    @CurrentOrg() orgId: string,
  ) {
    return this.websiteAuditService.getLatestAudit(leadId, orgId);
  }
}
