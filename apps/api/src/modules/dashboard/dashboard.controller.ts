import { Controller, Get, Query } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('overview')
  async getOverview(@CurrentOrg() orgId: string) {
    return this.dashboardService.getOverview(orgId);
  }

  @Get('search')
  async quickSearch(
    @Query('q') q: string,
    @CurrentOrg() orgId: string,
  ) {
    return this.dashboardService.quickSearch(q, orgId);
  }
}
