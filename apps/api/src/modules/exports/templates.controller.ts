import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { ExportsService } from './exports.service';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentAuth, CurrentOrg } from '../../common/decorators/tenant.decorator';
import type { AuthContext } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

const templateSchema = z.object({
  name: z.string().trim().min(2).max(150),
  headers: z.array(z.string().trim().min(1).max(100)).min(1).max(40),
  columnMapping: z.record(z.string(), z.string().nullable()),
});

@Controller('templates')
export class TemplatesController {
  constructor(private readonly exportsService: ExportsService) {}

  @Get()
  listTemplates(@CurrentOrg() orgId: string) {
    return this.exportsService.listTemplates(orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  createTemplate(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(templateSchema)) dto: z.infer<typeof templateSchema>,
  ) {
    return this.exportsService.createTemplate(auth.organizationId, auth.userId, dto);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Patch(':id')
  updateTemplate(
    @CurrentOrg() orgId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(templateSchema.partial())) dto: Partial<z.infer<typeof templateSchema>>,
  ) {
    return this.exportsService.updateTemplate(orgId, id, dto);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Delete(':id')
  deleteTemplate(
    @CurrentOrg() orgId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.exportsService.deleteTemplate(orgId, id);
  }
}
