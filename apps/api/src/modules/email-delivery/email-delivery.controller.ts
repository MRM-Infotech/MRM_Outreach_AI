import { Controller } from '@nestjs/common';
import { EmailDeliveryService } from './email-delivery.service';

@Controller('email-delivery')
export class EmailDeliveryController {
  constructor(protected readonly service: EmailDeliveryService) {}
}
