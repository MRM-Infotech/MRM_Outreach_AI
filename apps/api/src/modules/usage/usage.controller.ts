import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { UsageService, AnalyticsResponse } from './usage.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@Controller('usage')
export class UsageController {
  constructor(protected readonly service: UsageService) {}

  @Get('analytics')
  @UseGuards(JwtAuthGuard)
  async getAnalytics(@Req() req: any): Promise<AnalyticsResponse> {
    const orgId = req.user?.organizationId;
    return this.service.getAnalytics(orgId);
  }
}
