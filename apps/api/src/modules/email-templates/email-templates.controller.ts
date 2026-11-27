import { Controller } from '@nestjs/common';
import { EmailTemplatesService } from './email-templates.service';

@Controller('email-templates')
export class EmailTemplatesController {
  constructor(protected readonly service: EmailTemplatesService) {}
}
