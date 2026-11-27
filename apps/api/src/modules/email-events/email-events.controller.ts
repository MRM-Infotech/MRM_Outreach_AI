import { Controller } from '@nestjs/common';
import { EmailEventsService } from './email-events.service';

@Controller('email-events')
export class EmailEventsController {
  constructor(protected readonly service: EmailEventsService) {}
}
