import { Controller } from '@nestjs/common';
import { CampaignRecipientsService } from './campaign-recipients.service';

@Controller('campaign-recipients')
export class CampaignRecipientsController {
  constructor(protected readonly service: CampaignRecipientsService) {}
}
