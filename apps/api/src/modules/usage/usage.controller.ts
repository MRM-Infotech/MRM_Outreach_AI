import { Controller } from '@nestjs/common';
import { UsageService } from './usage.service';

@Controller('usage')
export class UsageController {
  constructor(protected readonly service: UsageService) {}
}
