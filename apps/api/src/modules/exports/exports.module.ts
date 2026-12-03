import { Module } from '@nestjs/common';
import { ExportsService } from './exports.service';
import { ExportsProcessor } from './exports.processor';
import { ExportsController } from './exports.controller';
import { TemplatesController } from './templates.controller';

@Module({
  controllers: [ExportsController, TemplatesController],
  providers: [ExportsService, ExportsProcessor],
  exports: [ExportsService],
})
export class ExportsModule {}
