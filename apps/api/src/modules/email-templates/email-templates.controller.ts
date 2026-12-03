import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { EmailTemplatesService } from './email-templates.service';
import { CreateEmailTemplateDto, UpdateEmailTemplateDto } from './dto/email-template.dto';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('email-templates')
export class EmailTemplatesController {
  constructor(private readonly emailTemplatesService: EmailTemplatesService) {}

  @Get()
  async findAll(
    @Query('search') search?: string,
    @Query('category') category?: string,
    @CurrentOrg() orgId?: string,
  ) {
    return this.emailTemplatesService.findAll(orgId, search, category);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @CurrentOrg() orgId: string) {
    return this.emailTemplatesService.findOne(id, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post()
  async create(
    @Body() dto: CreateEmailTemplateDto,
    @CurrentOrg() orgId: string,
  ) {
    return this.emailTemplatesService.create(dto, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('seed-starters')
  async seedStarters(@CurrentOrg() orgId: string) {
    return this.emailTemplatesService.seedStarters(orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post(':id/duplicate')
  async duplicate(@Param('id') id: string, @CurrentOrg() orgId: string) {
    return this.emailTemplatesService.duplicate(id, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateEmailTemplateDto,
    @CurrentOrg() orgId: string,
  ) {
    return this.emailTemplatesService.update(id, dto, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Delete(':id')
  async remove(@Param('id') id: string, @CurrentOrg() orgId: string) {
    return this.emailTemplatesService.remove(id, orgId);
  }
}
