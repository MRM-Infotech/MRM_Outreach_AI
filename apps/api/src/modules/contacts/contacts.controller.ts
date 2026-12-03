import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { ContactsService } from './contacts.service';
import { CreateContactDto, UpdateContactDto } from './dto/contact.dto';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('contacts')
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Get('lead/:leadId')
  async findByLead(
    @Param('leadId') leadId: string,
    @CurrentOrg() orgId: string,
  ) {
    return this.contactsService.findByLead(leadId, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('lead/:leadId')
  async create(
    @Param('leadId') leadId: string,
    @Body() dto: CreateContactDto,
    @CurrentOrg() orgId: string,
  ) {
    return this.contactsService.create(leadId, dto, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateContactDto,
    @CurrentOrg() orgId: string,
  ) {
    return this.contactsService.update(id, dto, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Patch(':id/primary')
  async setPrimary(
    @Param('id') id: string,
    @CurrentOrg() orgId: string,
  ) {
    return this.contactsService.setPrimary(id, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Delete(':id')
  async remove(
    @Param('id') id: string,
    @CurrentOrg() orgId: string,
  ) {
    return this.contactsService.remove(id, orgId);
  }
}
