import { Module } from '@nestjs/common';
import { IntegrationsModule } from '../integrations/integrations.module';
import { LeadsService } from './leads.service';
import { LeadsController } from './leads.controller';
import { EmailAnalyzerService } from './services/email-analyzer.service';
import { XlsxExportService } from './services/xlsx-export.service';
import { LeadDiscoveryService } from './services/lead-discovery.service';
import { DeepCrawlerService } from './services/deep-crawler.service';
import { BatchScraperService } from './services/batch-scraper.service';
import { ProExportService } from './services/pro-export.service';

@Module({
  imports: [IntegrationsModule],
  controllers: [LeadsController],
  providers: [
    LeadsService,
    EmailAnalyzerService,
    XlsxExportService,
    LeadDiscoveryService,
    DeepCrawlerService,
    BatchScraperService,
    ProExportService,
  ],
  exports: [
    LeadsService,
    EmailAnalyzerService,
    XlsxExportService,
    LeadDiscoveryService,
    DeepCrawlerService,
    BatchScraperService,
    ProExportService,
  ],
})
export class LeadsModule {}
