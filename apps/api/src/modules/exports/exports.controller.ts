import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
} from '@nestjs/common';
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

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  requestExport(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(exportSchema)) dto: z.infer<typeof exportSchema>,
  ) {
    return this.exportsService.requestExport(auth.organizationId, auth.userId, dto);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Get(':exportId')
  getExportStatus(
    @CurrentOrg() orgId: string,
    @Param('exportId', new ParseUUIDPipe()) exportId: string,
  ) {
    return this.exportsService.getExportById(orgId, exportId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Get(':exportId/download')
  async downloadExport(
    @CurrentOrg() orgId: string,
    @Param('exportId', new ParseUUIDPipe()) exportId: string,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.exportsService.buildAuthenticatedExportBuffer(
      orgId,
      exportId,
    );

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(HttpStatus.OK).send(buffer);
  }
}
