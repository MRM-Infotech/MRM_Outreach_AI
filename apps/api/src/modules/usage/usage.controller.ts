import { Controller, Get } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { UsageService, AnalyticsResponse } from './usage.service';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('usage')
export class UsageController {
  constructor(protected readonly service: UsageService) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Get('analytics')
  async getAnalytics(@CurrentOrg() orgId: string): Promise<AnalyticsResponse> {
    return this.service.getAnalytics(orgId);
  }
}
