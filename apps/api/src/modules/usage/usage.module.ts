import { Module } from '@nestjs/common';
import { UsageService } from './usage.service';
import { UsageController } from './usage.controller';
import { SesProvider } from '../../integrations/email/ses.provider';

@Module({
  controllers: [UsageController],
  providers: [UsageService, SesProvider],
  exports: [UsageService],
})
export class UsageModule {}
