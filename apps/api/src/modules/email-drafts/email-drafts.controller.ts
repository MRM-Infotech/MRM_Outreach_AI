import { Controller } from '@nestjs/common';
import { EmailDraftsService } from './email-drafts.service';

@Controller('email-drafts')
export class EmailDraftsController {
  constructor(protected readonly service: EmailDraftsService) {}
}
