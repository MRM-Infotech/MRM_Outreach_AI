import { Controller } from '@nestjs/common';
import { ContactsService } from './contacts.service';

@Controller('contacts')
export class ContactsController {
  constructor(protected readonly service: ContactsService) {}
}
