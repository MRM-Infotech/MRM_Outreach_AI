import { Module } from '@nestjs/common';
import { LeadsService } from './leads.service';
import { LeadsController } from './leads.controller';
import { EmailAnalyzerService } from './services/email-analyzer.service';
import { XlsxExportService } from './services/xlsx-export.service';

@Module({
  controllers: [LeadsController],
  providers: [LeadsService, EmailAnalyzerService, XlsxExportService],
  exports: [LeadsService, EmailAnalyzerService, XlsxExportService],
})
export class LeadsModule {}
