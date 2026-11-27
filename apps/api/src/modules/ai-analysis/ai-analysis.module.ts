import { Module } from '@nestjs/common';
import { AiAnalysisService } from './ai-analysis.service';
import { AiAnalysisController } from './ai-analysis.controller';
import { PrismaModule } from '../../prisma/prisma.module';
import { WebsiteAuditModule } from '../website-audit/website-audit.module';

@Module({
  imports: [PrismaModule, WebsiteAuditModule],
  controllers: [AiAnalysisController],
  providers: [AiAnalysisService],
  exports: [AiAnalysisService],
})
export class AiAnalysisModule {}
