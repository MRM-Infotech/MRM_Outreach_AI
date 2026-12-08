import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Query,
  Res,
  HttpStatus,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import { SuppressionsService } from './suppressions.service';
import { CreateSuppressionDto, BulkSuppressionDto } from './dto/suppression.dto';
import {
  CurrentAuth,
  CurrentOrg,
} from '../../common/decorators/tenant.decorator';
import type { AuthContext } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Controller('suppressions')
export class SuppressionsController {
  constructor(private readonly suppressionsService: SuppressionsService) {}

  @Get()
  async findAll(
    @Query('search') search?: string,
    @Query('reason') reason?: string,
    @CurrentOrg() orgId?: string,
  ) {
    return this.suppressionsService.findAll(orgId, search, reason);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post()
  async create(
    @Body() dto: CreateSuppressionDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.suppressionsService.create(dto, auth.organizationId, auth.userId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('bulk')
  async bulkCreate(
    @Body() dto: BulkSuppressionDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.suppressionsService.bulkCreate(dto, auth.organizationId, auth.userId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Delete(':id')
  async remove(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.suppressionsService.remove(id, auth.organizationId, auth.userId);
  }
}
