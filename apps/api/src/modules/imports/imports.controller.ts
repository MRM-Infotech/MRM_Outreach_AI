import { Controller } from '@nestjs/common';
import { ImportsService } from './imports.service';

@Controller('imports')
export class ImportsController {
  constructor(protected readonly service: ImportsService) {}
}
