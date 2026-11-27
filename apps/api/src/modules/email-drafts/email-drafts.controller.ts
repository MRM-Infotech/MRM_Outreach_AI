import {
  Controller,
  Get,
  Patch,
  Post,
  Param,
  Body,
  Query,
  Headers,
} from '@nestjs/common';
import { EmailDraftsService } from './email-drafts.service';
import {
  UpdateStudioDraftDto,
  SendTestEmailDto,
  RegenerateDraftDto,
} from './dto/email-draft.dto';

@Controller('email-drafts')
export class EmailDraftsController {
  constructor(private readonly emailDraftsService: EmailDraftsService) {}

  @Get()
  async findAll(
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.emailDraftsService.findAll(orgId, status, search);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Headers('x-organization-id') orgId?: string) {
    return this.emailDraftsService.findOne(id, orgId);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateStudioDraftDto,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.emailDraftsService.update(id, dto, orgId);
  }

  @Post(':id/approve')
  async approve(@Param('id') id: string, @Headers('x-organization-id') orgId?: string) {
    return this.emailDraftsService.approve(id, orgId);
  }

  @Post(':id/reject')
  async reject(@Param('id') id: string, @Headers('x-organization-id') orgId?: string) {
    return this.emailDraftsService.reject(id, orgId);
  }

  @Post(':id/regenerate')
  async regenerate(
    @Param('id') id: string,
    @Body() dto: RegenerateDraftDto,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.emailDraftsService.regenerateWithAi(id, dto, orgId);
  }

  @Post('send-test')
  async sendTest(
    @Body() dto: SendTestEmailDto,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.emailDraftsService.sendTestEmail(dto, orgId);
  }
}
