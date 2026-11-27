import { Controller } from '@nestjs/common';
import { WebsiteAuditService } from './website-audit.service';

@Controller('website-audit')
export class WebsiteAuditController {
  constructor(protected readonly service: WebsiteAuditService) {}
}
