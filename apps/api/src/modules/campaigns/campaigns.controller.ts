import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Res,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto, UpdateEmailDraftDto } from './dto/create-campaign.dto';
import { CurrentAuth, CurrentOrg } from '../../common/decorators/tenant.decorator';
import type { AuthContext } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';

@Controller('campaigns')
export class CampaignsController {
  constructor(private readonly campaignsService: CampaignsService) {}

  @Get()
  findAll(@CurrentOrg() orgId: string) {
    return this.campaignsService.findAll(orgId);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentOrg() orgId: string,
  ) {
    return this.campaignsService.findOne(id, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post()
  create(
    @Body() dto: CreateCampaignDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.campaignsService.create(dto, auth.organizationId, auth.userId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post(':id/generate-drafts')
  generateDrafts(
    @Param('id') id: string,
    @CurrentOrg() orgId: string,
  ) {
    return this.campaignsService.generateDrafts(id, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Patch('emails/:emailLogId')
  updateDraft(
    @Param('emailLogId') emailLogId: string,
    @Body() dto: UpdateEmailDraftDto,
    @CurrentOrg() orgId: string,
  ) {
    return this.campaignsService.updateDraft(emailLogId, dto, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post(':id/send')
  sendCampaign(
    @Param('id') id: string,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.campaignsService.sendCampaign(id, auth.organizationId, auth.userId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post(':id/pause')
  pauseCampaign(
    @Param('id') id: string,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.campaignsService.setCampaignStatus(id, 'PAUSED', auth.organizationId, auth.userId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post(':id/start')
  startCampaign(
    @Param('id') id: string,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.campaignsService.sendCampaign(id, auth.organizationId, auth.userId);
  }

  @Public()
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
