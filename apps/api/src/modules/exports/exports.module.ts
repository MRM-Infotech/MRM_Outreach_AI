import { Module } from '@nestjs/common';
import { ExportsService } from './exports.service';
<<<<<<< HEAD
<<<<<<< HEAD
=======
import { ExportsProcessor } from './exports.processor';
>>>>>>> 8f2b2ac (feat(v1.1): add RLS hardening, 4-state email validation, XLSX export, bounded prompt agent, and deliverability guard)
=======
>>>>>>> 683c99d (Add BullMQ workers for XLSX exports and approved v1.1 agent runs)
import { ExportsController } from './exports.controller';
import { TemplatesController } from './templates.controller';

@Module({
  controllers: [ExportsController, TemplatesController],
<<<<<<< HEAD
<<<<<<< HEAD
  providers: [ExportsService],
=======
  providers: [ExportsService, ExportsProcessor],
>>>>>>> 8f2b2ac (feat(v1.1): add RLS hardening, 4-state email validation, XLSX export, bounded prompt agent, and deliverability guard)
=======
  providers: [ExportsService],
>>>>>>> 683c99d (Add BullMQ workers for XLSX exports and approved v1.1 agent runs)
  exports: [ExportsService],
})
export class ExportsModule {}
