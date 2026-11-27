import { Module } from '@nestjs/common';
import { EmailDraftsService } from './email-drafts.service';
import { EmailDraftsController } from './email-drafts.controller';

@Module({
  controllers: [EmailDraftsController],
  providers: [EmailDraftsService],
  exports: [EmailDraftsService],
})
export class EmailDraftsModule {}
