import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { MlService } from './ml.service';

@Controller('ml')
export class MlController {
  constructor(private readonly mlService: MlService) {}

  @Get('models')
  getModels() {
    return this.mlService.getModelsStatus();
  }

  @Get('overview')
  getOverview(@CurrentOrg() orgId: string) {
    return this.mlService.getWorkspaceMlOverview(orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('train')
  train(@CurrentOrg() orgId: string) {
    return this.mlService.trainModels(orgId);
  }

  @Post('predict/lead/:id')
  predictLead(@CurrentOrg() orgId: string, @Param('id') id: string) {
    return this.mlService.predictLead(orgId, id);
  }

  @Post('cluster')
  cluster(@CurrentOrg() orgId: string, @Query('k') k?: string) {
    const parsedK = Math.min(Math.max(Number(k) || 3, 2), 10);
    return this.mlService.clusterLeads(orgId, parsedK);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('assign/round-robin')
  assignRoundRobin(
    @Body()
    body: {
      itemIds: string[];
      candidates: Array<{ id: string; name: string; weight: number; activeLeads: number; isActive: boolean }>;
      mode?: 'ROUND_ROBIN' | 'WEIGHTED_ROUND_ROBIN' | 'LEAST_LOADED';
      startCursor?: number;
    },
  ) {
    return this.mlService.assignRoundRobin(
      body.itemIds ?? [],
      body.candidates ?? [],
      body.mode ?? 'WEIGHTED_ROUND_ROBIN',
      body.startCursor ?? 0,
    );
  }

  @Post('playground/run')
  runPlayground(
    @Body()
    body: {
      algorithm: string;
      features?: number[];
      text?: string;
      itemIds?: string[];
      candidates?: Array<{ id: string; name: string; weight: number; activeLeads: number; isActive: boolean }>;
    },
  ) {
    return this.mlService.runPlayground(body);
  }
}
