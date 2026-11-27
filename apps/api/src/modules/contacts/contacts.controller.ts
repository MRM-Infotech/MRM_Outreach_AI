import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Headers,
} from '@nestjs/common';
import { ContactsService } from './contacts.service';
import { CreateContactDto, UpdateContactDto } from './dto/contact.dto';

@Controller('contacts')
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Get('lead/:leadId')
  async findByLead(
    @Param('leadId') leadId: string,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.contactsService.findByLead(leadId, orgId);
  }

  @Post('lead/:leadId')
  async create(
    @Param('leadId') leadId: string,
    @Body() dto: CreateContactDto,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.contactsService.create(leadId, dto, orgId);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateContactDto,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.contactsService.update(id, dto, orgId);
  }

  @Patch(':id/primary')
  async setPrimary(
    @Param('id') id: string,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.contactsService.setPrimary(id, orgId);
  }

  @Delete(':id')
  async remove(
    @Param('id') id: string,
    @Headers('x-organization-id') orgId?: string
  ) {
    return this.contactsService.remove(id, orgId);
  }
}
