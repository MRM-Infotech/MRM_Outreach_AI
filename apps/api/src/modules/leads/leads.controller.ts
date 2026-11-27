import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Headers,
} from '@nestjs/common';
import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { QueryLeadsDto } from './dto/query-leads.dto';

@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Get()
  findAll(
    @Query() query: QueryLeadsDto,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.findAll(query, orgId);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.findOne(id, orgId);
  }

  @Post()
  create(
    @Body() createLeadDto: CreateLeadDto,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.create(createLeadDto, orgId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateLeadDto: UpdateLeadDto,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.update(id, updateLeadDto, orgId);
  }

  @Delete(':id')
  remove(
    @Param('id') id: string,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.remove(id, orgId);
  }
}
