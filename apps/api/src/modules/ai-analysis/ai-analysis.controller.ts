import { Controller, Get, Post, Param, Body, Headers } from '@nestjs/common';
import { AiAnalysisService } from './ai-analysis.service';

@Controller('ai-analysis')
export class AiAnalysisController {
  constructor(private readonly aiAnalysisService: AiAnalysisService) {}

  @Get()
  async getOverview(@Headers('x-organization-id') orgId?: string) {
    return this.aiAnalysisService.getOverview(orgId);
  }

  @Post('lead/:leadId')
  async analyzeLead(
    @Param('leadId') leadId: string,
    @Body('forceFresh') forceFresh?: boolean,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.aiAnalysisService.analyzeLead(leadId, Boolean(forceFresh), orgId);
  }
}
