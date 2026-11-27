import { Controller } from '@nestjs/common';
import { SuppressionsService } from './suppressions.service';

@Controller('suppressions')
export class SuppressionsController {
  constructor(protected readonly service: SuppressionsService) {}
}
