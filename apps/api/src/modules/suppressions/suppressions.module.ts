import { Module } from '@nestjs/common';
import { SuppressionsService } from './suppressions.service';
import { SuppressionsController } from './suppressions.controller';
import { PublicUnsubscribeController } from './public-unsubscribe.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [SuppressionsController, PublicUnsubscribeController],
  providers: [SuppressionsService],
  exports: [SuppressionsService],
})
export class SuppressionsModule {}
