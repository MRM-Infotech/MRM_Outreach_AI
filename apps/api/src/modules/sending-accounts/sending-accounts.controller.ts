import { Controller } from '@nestjs/common';
import { SendingAccountsService } from './sending-accounts.service';

@Controller('sending-accounts')
export class SendingAccountsController {
  constructor(protected readonly service: SendingAccountsService) {}
}
