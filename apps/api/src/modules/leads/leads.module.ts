import { Module } from '@nestjs/common';
import { LeadsService } from './leads.service';
import { LeadsController } from './leads.controller';
import { EmailAnalyzerService } from './services/email-analyzer.service';
import { XlsxExportService } from './services/xlsx-export.service';
import { LeadDiscoveryService } from './services/lead-discovery.service';

@Module({
  controllers: [LeadsController],
  providers: [LeadsService, EmailAnalyzerService, XlsxExportService, LeadDiscoveryService],
  exports: [LeadsService, EmailAnalyzerService, XlsxExportService, LeadDiscoveryService],
})
export class LeadsModule {}
