import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { ServiceOfferingsService } from './service-offerings.service';
import {
  CreateServiceOfferingDto,
  UpdateServiceOfferingDto,
} from './dto/service-offering.dto';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('service-offerings')
export class ServiceOfferingsController {
  constructor(private readonly service: ServiceOfferingsService) {}

  @Get()
  async findAll(@CurrentOrg() orgId: string) {
    return this.service.findAll(orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('seed-defaults')
  async seedDefaults(@CurrentOrg() orgId: string) {
    return this.service.seedDefaults(orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post()
  async create(@CurrentOrg() orgId: string, @Body() dto: CreateServiceOfferingDto) {
    return this.service.create(orgId, dto);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Patch(':id')
  async update(
    @CurrentOrg() orgId: string,
    @Param('id') id: string,
    @Body() dto: UpdateServiceOfferingDto,
  ) {
    return this.service.update(id, orgId, dto);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Delete(':id')
  async delete(@CurrentOrg() orgId: string, @Param('id') id: string) {
    return this.service.delete(id, orgId);
  }
}
