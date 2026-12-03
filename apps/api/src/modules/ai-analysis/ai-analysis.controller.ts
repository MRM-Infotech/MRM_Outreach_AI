import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AiAnalysisService } from './ai-analysis.service';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('ai-analysis')
export class AiAnalysisController {
  constructor(private readonly aiAnalysisService: AiAnalysisService) {}

  @Get()
  async getOverview(@CurrentOrg() orgId: string) {
    return this.aiAnalysisService.getOverview(orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('lead/:leadId')
  async analyzeLead(
    @Param('leadId') leadId: string,
    @Body('forceFresh') forceFresh?: boolean,
    @CurrentOrg() orgId?: string,
  ) {
    return this.aiAnalysisService.analyzeLead(leadId, Boolean(forceFresh), orgId);
  }
}
