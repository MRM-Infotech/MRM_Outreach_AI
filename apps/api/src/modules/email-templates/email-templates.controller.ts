import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  Headers,
} from '@nestjs/common';
import { EmailTemplatesService } from './email-templates.service';
import { CreateEmailTemplateDto, UpdateEmailTemplateDto } from './dto/email-template.dto';

@Controller('email-templates')
export class EmailTemplatesController {
  constructor(private readonly emailTemplatesService: EmailTemplatesService) {}

  @Get()
  async findAll(
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.emailTemplatesService.findAll(orgId, search, category);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Headers('x-organization-id') orgId?: string) {
    return this.emailTemplatesService.findOne(id, orgId);
  }

  @Post()
  async create(
    @Body() dto: CreateEmailTemplateDto,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.emailTemplatesService.create(dto, orgId);
  }

  @Post('seed-starters')
  async seedStarters(@Headers('x-organization-id') orgId?: string) {
    return this.emailTemplatesService.seedStarters(orgId);
  }

  @Post(':id/duplicate')
  async duplicate(@Param('id') id: string, @Headers('x-organization-id') orgId?: string) {
    return this.emailTemplatesService.duplicate(id, orgId);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateEmailTemplateDto,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.emailTemplatesService.update(id, dto, orgId);
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @Headers('x-organization-id') orgId?: string) {
    return this.emailTemplatesService.remove(id, orgId);
  }
}
