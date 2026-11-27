import { Module } from '@nestjs/common';
import { SuppressionsService } from './suppressions.service';
import { SuppressionsController } from './suppressions.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [SuppressionsController],
  providers: [SuppressionsService],
  exports: [SuppressionsService],
})
export class SuppressionsModule {}
