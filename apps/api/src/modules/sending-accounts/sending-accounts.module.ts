import { Module } from '@nestjs/common';
import { SendingAccountsService } from './sending-accounts.service';
import { SendingAccountsController } from './sending-accounts.controller';

@Module({
  controllers: [SendingAccountsController],
  providers: [SendingAccountsService],
  exports: [SendingAccountsService],
})
export class SendingAccountsModule {}
