import { Controller } from '@nestjs/common';
import { AutomationService } from './automation.service';

@Controller('automation')
export class AutomationController {
  constructor(protected readonly service: AutomationService) {}
}
