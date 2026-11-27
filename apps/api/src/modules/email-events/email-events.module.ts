import { Module } from '@nestjs/common';
import { EmailEventsService } from './email-events.service';
import { EmailEventsController } from './email-events.controller';

@Module({
  controllers: [EmailEventsController],
  providers: [EmailEventsService],
  exports: [EmailEventsService],
})
export class EmailEventsModule {}
