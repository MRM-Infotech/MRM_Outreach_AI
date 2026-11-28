import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ServiceOfferingsService } from './service-offerings.service';
import {
  CreateServiceOfferingDto,
  UpdateServiceOfferingDto,
} from './dto/service-offering.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@Controller('service-offerings')
@UseGuards(JwtAuthGuard)
export class ServiceOfferingsController {
  constructor(private readonly service: ServiceOfferingsService) {}

  @Get()
  async findAll(@Req() req: any) {
    const orgId = req.user?.organizationId;
    return this.service.findAll(orgId);
  }

  @Post('seed-defaults')
  async seedDefaults(@Req() req: any) {
    const orgId = req.user?.organizationId;
    return this.service.seedDefaults(orgId);
  }

  @Post()
  async create(@Req() req: any, @Body() dto: CreateServiceOfferingDto) {
    const orgId = req.user?.organizationId;
    return this.service.create(orgId, dto);
  }

  @Patch(':id')
  async update(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateServiceOfferingDto,
  ) {
    const orgId = req.user?.organizationId;
    return this.service.update(id, orgId, dto);
  }

  @Delete(':id')
  async delete(@Req() req: any, @Param('id') id: string) {
    const orgId = req.user?.organizationId;
    return this.service.delete(id, orgId);
  }
}
