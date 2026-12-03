import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { WebhooksService } from './webhooks.service';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Public()
  @Post('ses')
  @HttpCode(HttpStatus.OK)
  handleSesWebhook(@Body() body: unknown) {
    return this.webhooksService.handleSesWebhook(body);
  }
}
