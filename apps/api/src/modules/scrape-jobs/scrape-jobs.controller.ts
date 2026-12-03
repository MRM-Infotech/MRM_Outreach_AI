import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Headers,
  UsePipes,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { ScrapeJobsService } from './scrape-jobs.service';
import { createScrapeJobSchema } from './dto/scrape-job.dto';
import type { CreateScrapeJobDto } from './dto/scrape-job.dto';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentAuth, CurrentOrg } from '../../common/decorators/tenant.decorator';
import type { AuthContext } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('scrape-jobs')
export class ScrapeJobsController {
  constructor(private readonly scrapeJobsService: ScrapeJobsService) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Headers('x-idempotency-key') idempotencyKey: string | undefined,
    @Body(new ZodValidationPipe(createScrapeJobSchema)) dto: CreateScrapeJobDto,
  ) {
    return this.scrapeJobsService.create(
      auth.organizationId,
      auth.userId,
      idempotencyKey,
      dto,
    );
  }

  @Get()
  findAll(@CurrentOrg() orgId: string) {
    return this.scrapeJobsService.findAll(orgId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentOrg() orgId: string) {
    return this.scrapeJobsService.findOne(id, orgId);
  }
}
