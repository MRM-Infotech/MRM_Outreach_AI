import { Controller } from '@nestjs/common';
import { ServiceOfferingsService } from './service-offerings.service';

@Controller('service-offerings')
export class ServiceOfferingsController {
  constructor(protected readonly service: ServiceOfferingsService) {}
}
