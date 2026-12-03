import { Module } from '@nestjs/common';
import { ExportsService } from './exports.service';
<<<<<<< HEAD
=======
import { ExportsProcessor } from './exports.processor';
>>>>>>> 8f2b2ac (feat(v1.1): add RLS hardening, 4-state email validation, XLSX export, bounded prompt agent, and deliverability guard)
import { ExportsController } from './exports.controller';
import { TemplatesController } from './templates.controller';

@Module({
  controllers: [ExportsController, TemplatesController],
<<<<<<< HEAD
  providers: [ExportsService],
=======
  providers: [ExportsService, ExportsProcessor],
>>>>>>> 8f2b2ac (feat(v1.1): add RLS hardening, 4-state email validation, XLSX export, bounded prompt agent, and deliverability guard)
  exports: [ExportsService],
})
export class ExportsModule {}
