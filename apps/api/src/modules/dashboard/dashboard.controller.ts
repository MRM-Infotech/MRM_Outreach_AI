import { Controller, Get, Query, Headers } from '@nestjs/common';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('overview')
  async getOverview(@Headers('x-organization-id') orgId?: string) {
    return this.dashboardService.getOverview(orgId);
  }

  @Get('search')
  async quickSearch(
    @Query('q') q: string,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.dashboardService.quickSearch(q, orgId);
  }
}
