import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { SmtpAccountsService } from './smtp-accounts.service';
import { CreateSmtpAccountDto } from './dto/create-smtp-account.dto';
import { CurrentAuth, CurrentOrg } from '../../common/decorators/tenant.decorator';
import type { AuthContext } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('smtp-accounts')
export class SmtpAccountsController {
  constructor(private readonly smtpAccountsService: SmtpAccountsService) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Get()
  findAll(@CurrentOrg() orgId: string) {
    return this.smtpAccountsService.findAll(orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Post()
  create(
    @Body() dto: CreateSmtpAccountDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.smtpAccountsService.create(dto, auth.organizationId, auth.userId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Delete(':id')
  remove(
    @Param('id') id: string,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.smtpAccountsService.remove(id, auth.organizationId, auth.userId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Post(':id/test')
  testConnection(
    @Param('id') id: string,
    @CurrentOrg() orgId: string,
  ) {
    return this.smtpAccountsService.testConnection(id, orgId);
  }
}
