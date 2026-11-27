import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Headers,
} from '@nestjs/common';
import { SmtpAccountsService } from './smtp-accounts.service';
import { CreateSmtpAccountDto } from './dto/create-smtp-account.dto';

@Controller('smtp-accounts')
export class SmtpAccountsController {
  constructor(private readonly smtpAccountsService: SmtpAccountsService) {}

  @Get()
  findAll(@Headers('x-organization-id') orgId?: string) {
    return this.smtpAccountsService.findAll(orgId);
  }

  @Post()
  create(
    @Body() dto: CreateSmtpAccountDto,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.smtpAccountsService.create(dto, orgId);
  }

  @Delete(':id')
  remove(
    @Param('id') id: string,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.smtpAccountsService.remove(id, orgId);
  }

  @Post(':id/test')
  testConnection(
    @Param('id') id: string,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.smtpAccountsService.testConnection(id, orgId);
  }
}
