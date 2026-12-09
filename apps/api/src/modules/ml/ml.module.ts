import { Module } from '@nestjs/common';
import { WebsiteAuditModule } from '../website-audit/website-audit.module';
import { MlController } from './ml.controller';
import { MlService } from './ml.service';

@Module({
  imports: [WebsiteAuditModule],
  controllers: [MlController],
  providers: [MlService],
  exports: [MlService],
})
export class MlModule {}
