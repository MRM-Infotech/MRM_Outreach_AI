import { Controller, Get, Param, Res } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import { ImportsService } from './imports.service';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('imports')
export class ImportsController {
  constructor(protected readonly service: ImportsService) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Get()
  listImports(@CurrentOrg() orgId: string) {
    return this.service.listImports(orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Get(':id/rejected-report')
  async downloadRejectedReport(
    @CurrentOrg() orgId: string,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const csv = await this.service.getRejectedReportCsv(orgId, id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="rejected_${id}.csv"`);
    return res.send(csv);
  }
}
