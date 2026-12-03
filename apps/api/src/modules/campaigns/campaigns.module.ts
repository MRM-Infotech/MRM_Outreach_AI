import { Module } from '@nestjs/common';
import { CampaignsService } from './campaigns.service';
import { CampaignsController } from './campaigns.controller';
import { DeliverabilityGuardService } from './services/deliverability-guard.service';
import { SuppressionsModule } from '../suppressions/suppressions.module';
import { SesProvider } from '../../integrations/email/ses.provider';

@Module({
  imports: [SuppressionsModule],
  controllers: [CampaignsController],
  providers: [CampaignsService, DeliverabilityGuardService, SesProvider],
  exports: [CampaignsService, DeliverabilityGuardService],
})
export class CampaignsModule {}
