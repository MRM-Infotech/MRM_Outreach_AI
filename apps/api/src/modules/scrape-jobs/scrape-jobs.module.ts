import { Module } from '@nestjs/common';
import { ScrapeJobsController } from './scrape-jobs.controller';
import { ScrapeJobsService } from './scrape-jobs.service';
import { ScrapeJobsProcessor } from './scrape-jobs.processor';

@Module({
  controllers: [ScrapeJobsController],
  providers: [ScrapeJobsService, ScrapeJobsProcessor],
  exports: [ScrapeJobsService],
})
export class ScrapeJobsModule {}
