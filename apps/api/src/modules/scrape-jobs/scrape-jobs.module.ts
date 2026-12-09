import { Module } from '@nestjs/common';
import { ScraperModule } from '../scraper/scraper.module';
import { ScrapeJobsController } from './scrape-jobs.controller';
import { SearchRunsController } from './search-runs.controller';
import { ScrapeJobsService } from './scrape-jobs.service';
import { ScrapeJobsProcessor } from './scrape-jobs.processor';

@Module({
  imports: [ScraperModule],
  controllers: [ScrapeJobsController, SearchRunsController],
  providers: [ScrapeJobsService, ScrapeJobsProcessor],
  exports: [ScrapeJobsService],
})
export class ScrapeJobsModule {}
