import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Headers,
  Res,
} from '@nestjs/common';
import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto, UpdateEmailDraftDto } from './dto/create-campaign.dto';
import type { Response } from 'express';

@Controller('campaigns')
export class CampaignsController {
  constructor(private readonly campaignsService: CampaignsService) {}

  @Get()
  findAll(@Headers('x-organization-id') orgId?: string) {
    return this.campaignsService.findAll(orgId);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.campaignsService.findOne(id, orgId);
  }

  @Post()
  create(
    @Body() dto: CreateCampaignDto,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.campaignsService.create(dto, orgId);
  }

  @Post(':id/generate-drafts')
  generateDrafts(
    @Param('id') id: string,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.campaignsService.generateDrafts(id, orgId);
  }

  @Patch('emails/:emailLogId')
  updateDraft(
    @Param('emailLogId') emailLogId: string,
    @Body() dto: UpdateEmailDraftDto,
  ) {
    return this.campaignsService.updateDraft(emailLogId, dto);
  }

  @Post(':id/send')
  sendCampaign(
    @Param('id') id: string,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.campaignsService.sendCampaign(id, orgId);
  }

  @Get('track/open/:trackingId')
  async trackOpen(
    @Param('trackingId') trackingId: string,
    @Res() res: Response,
  ) {
    const gif = await this.campaignsService.trackOpen(trackingId);
    res.setHeader('Content-Type', 'image/gif');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.send(gif);
  }
}
