import { Module } from '@nestjs/common';
import { EmailDraftsService } from './email-drafts.service';
import { EmailDraftsController } from './email-drafts.controller';
import { DraftsCompatController } from './drafts-compat.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [EmailDraftsController, DraftsCompatController],
  providers: [EmailDraftsService],
  exports: [EmailDraftsService],
})
export class EmailDraftsModule {}
