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

  @Public()
  @Get('unsubscribe')
  async handleUnsubscribe(
    @Query('email') email: string,
    @Query('orgId') orgId: string,
    @Res() res: Response,
  ) {
    await this.suppressionsService.handlePublicUnsubscribe(email, orgId);

    const safeEmail = escapeHtml(email || 'address');
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Unsubscribed Successfully</title>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background-color: #0a0a0a; color: #f5f5f5; }
            .card { background: #171717; border: 1px solid #262626; border-radius: 12px; padding: 40px; max-width: 440px; text-align: center; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.5); }
            h2 { margin: 0 0 12px; font-size: 22px; color: #ffffff; }
            p { margin: 0 0 20px; font-size: 14px; color: #a3a3a3; line-height: 1.5; }
            .badge { display: inline-block; background: #064e3b; color: #34d399; padding: 6px 14px; border-radius: 9999px; font-size: 13px; font-weight: 500; }
          </style>
        </head>
        <body>
          <div class="card">
            <div style="font-size: 40px; margin-bottom: 16px;">&#9993;&#65039;</div>
            <h2>Unsubscribed Successfully</h2>
            <p>Your email (<strong>${safeEmail}</strong>) has been added to our suppression list. You will not receive any further automated emails from our team.</p>
            <div class="badge">CAN-SPAM Compliant</div>
          </div>
        </body>
      </html>
    `;

    return res.status(HttpStatus.OK).type('text/html').send(html);
  }
}
