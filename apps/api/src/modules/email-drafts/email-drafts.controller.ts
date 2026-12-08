import {
  Controller,
  Get,
  Patch,
  Post,
  Param,
  Body,
  Query,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { EmailDraftsService } from './email-drafts.service';
import {
  UpdateStudioDraftDto,
  SendTestEmailDto,
  RegenerateDraftDto,
} from './dto/email-draft.dto';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('email-drafts')
export class EmailDraftsController {
  constructor(private readonly emailDraftsService: EmailDraftsService) {}

  @Get()
  async findAll(
    @Query('status') status?: string,
    @Query('search') search?: string,
    @CurrentOrg() orgId?: string,
  ) {
    return this.emailDraftsService.findAll(orgId, status, search);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @CurrentOrg() orgId: string) {
    return this.emailDraftsService.findOne(id, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateStudioDraftDto,
    @CurrentOrg() orgId: string,
  ) {
    return this.emailDraftsService.update(id, dto, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post(':id/approve')
  async approve(@Param('id') id: string, @CurrentOrg() orgId: string) {
    return this.emailDraftsService.approve(id, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post(':id/reject')
  async reject(@Param('id') id: string, @CurrentOrg() orgId: string) {
    return this.emailDraftsService.reject(id, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post(':id/regenerate')
  async regenerate(
    @Param('id') id: string,
    @Body() dto: RegenerateDraftDto,
    @CurrentOrg() orgId: string,
  ) {
    return this.emailDraftsService.regenerateWithAi(id, dto, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('generate')
  async generateForLead(
    @Body() body: { leadId: string },
    @CurrentOrg() orgId: string,
  ) {
    return this.emailDraftsService.generateForLead(body.leadId, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('send-test')
  async sendTest(
    @Body() dto: SendTestEmailDto,
    @CurrentOrg() orgId: string,
  ) {
    return this.emailDraftsService.sendTestEmail(dto, orgId);
  }
}
