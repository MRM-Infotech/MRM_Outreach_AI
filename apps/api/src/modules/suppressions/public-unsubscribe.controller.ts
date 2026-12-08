import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Query,
  Body,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { SuppressionsService } from './suppressions.service';
import { Public } from '../../common/decorators/public.decorator';
import { escapeHtmlText } from '../../common/utils/email-renderer.util';

@Controller('public')
export class PublicUnsubscribeController {
  constructor(private readonly suppressionsService: SuppressionsService) {}

  @Public()
  @Get('unsubscribe')
  async unsubscribeGet(
    @Query('token') token: string | undefined,
    @Res() res: Response,
  ) {
    const result = await this.suppressionsService.handleTokenUnsubscribe(token || '');
    const status = result.success ? HttpStatus.OK : HttpStatus.BAD_REQUEST;
    const heading = result.success ? 'Unsubscribed Successfully' : 'Invalid Unsubscribe Link';
    const message = result.success
      ? `Your email (${escapeHtmlText(result.email || 'address')}) has been removed from future automated outreach.`
      : escapeHtmlText(result.message);

    const html = `<!DOCTYPE html>
<html>
  <head>
    <title>${heading}</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background-color: #0a0a0a; color: #f5f5f5; }
      .card { background: #171717; border: 1px solid #262626; border-radius: 12px; padding: 40px; max-width: 440px; text-align: center; }
      h2 { margin: 0 0 12px; font-size: 22px; color: #ffffff; }
      p { margin: 0 0 20px; font-size: 14px; color: #a3a3a3; line-height: 1.5; }
      .badge { display: inline-block; background: ${result.success ? '#064e3b' : '#7f1d1d'}; color: ${result.success ? '#34d399' : '#fca5a5'}; padding: 6px 14px; border-radius: 9999px; font-size: 13px; font-weight: 500; }
    </style>
  </head>
  <body>
    <div class="card">
      <h2>${heading}</h2>
      <p>${message}</p>
      <div class="badge">${result.success ? 'CAN-SPAM Compliant' : 'Request Failed'}</div>
    </div>
  </body>
</html>`;

    return res.status(status).type('text/html').send(html);
  }

  @Public()
  @Post('unsubscribe')
  @HttpCode(HttpStatus.OK)
  async unsubscribePost(
    @Query('token') queryToken?: string,
    @Body('token') bodyToken?: string,
  ) {
    const rawToken = (bodyToken ?? queryToken ?? '').trim();
    if (rawToken.length < 16 || rawToken.length > 256) {
      throw new BadRequestException('A valid unsubscribe token is required.');
    }
    const result = await this.suppressionsService.handleTokenUnsubscribe(rawToken);
    if (!result.success) {
      throw new BadRequestException(result.message);
    }
    return { unsubscribed: true, email: result.email };
  }
}
