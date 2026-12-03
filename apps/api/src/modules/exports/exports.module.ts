import { Module } from '@nestjs/common';
import { ExportsService } from './exports.service';
import { ExportsController } from './exports.controller';
import { TemplatesController } from './templates.controller';

@Module({
  controllers: [ExportsController, TemplatesController],
  providers: [ExportsService],
  exports: [ExportsService],
})
export class ExportsModule {}
