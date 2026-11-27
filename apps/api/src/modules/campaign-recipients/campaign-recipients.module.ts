import { Module } from '@nestjs/common';
import { CampaignRecipientsService } from './campaign-recipients.service';
import { CampaignRecipientsController } from './campaign-recipients.controller';

@Module({
  controllers: [CampaignRecipientsController],
  providers: [CampaignRecipientsService],
  exports: [CampaignRecipientsService],
})
export class CampaignRecipientsModule {}
