import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import * as fs from 'node:fs';
import type { Response } from 'express';
import { LeadStatus, UserRole } from '@prisma/client';
import { z } from 'zod';
import { ExportsService } from './exports.service';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentAuth, CurrentOrg } from '../../common/decorators/tenant.decorator';
import type { AuthContext } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

const exportSchema = z.object({
  templateId: z.string().uuid().optional(),
  selectedColumns: z.array(z.string().max(100)).max(30).optional(),
  filters: z
    .object({
      validEmailOnly: z.boolean().optional(),
      noWebsiteOnly: z.boolean().optional(),
      status: z.nativeEnum(LeadStatus).optional(),
    })
    .optional(),
});

@Controller('exports')
export class ExportsController {
  constructor(private readonly exportsService: ExportsService) {}

  @Get()
  listExports(@CurrentOrg() orgId: string) {
    return this.exportsService.listExports(orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER, UserRole.VIEWER)
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  requestExport(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(exportSchema)) dto: z.infer<typeof exportSchema>,
  ) {
    return this.exportsService.requestExport(auth.organizationId, auth.userId, dto);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER, UserRole.VIEWER)
  @Get(':exportId/download')
  async downloadExport(
    @CurrentOrg() orgId: string,
    @Param('exportId', new ParseUUIDPipe()) exportId: string,
    @Query('token') token: string | undefined,
    @Res() res: Response,
  ) {
    if (!token || !token.trim()) {
      throw new BadRequestException('Invalid download request');
    }

    const { filePath, filename } = await this.exportsService.resolveDownloadFile(
      orgId,
      exportId,
      token.trim(),
    );

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return fs.createReadStream(filePath).pipe(res);
  }
}
