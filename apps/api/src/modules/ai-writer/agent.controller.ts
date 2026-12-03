import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { PromptAgentService } from './prompt-agent.service';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentAuth, CurrentOrg } from '../../common/decorators/tenant.decorator';
import type { AuthContext } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

const planBodySchema = z.object({
  prompt: z.string().trim().min(5).max(1200),
});

@Controller('agent')
export class AgentController {
  constructor(private readonly promptAgentService: PromptAgentService) {}

  @Get('runs')
  findAll(@CurrentOrg() orgId: string) {
    return this.promptAgentService.findAll(orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER, UserRole.VIEWER)
  @Get(':runId')
  async getRun(
    @CurrentOrg() orgId: string,
    @Param('runId', new ParseUUIDPipe()) runId: string,
  ) {
    const agentRun = await this.promptAgentService.findOne(orgId, runId);
    return { agentRun };
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('plan')
  @HttpCode(HttpStatus.CREATED)
  async createPlan(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(planBodySchema)) body: { prompt: string },
  ) {
    const agentRun = await this.promptAgentService.createPreview(
      auth.organizationId,
      auth.userId,
      body.prompt,
    );
    return { agentRun };
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post(':runId/approve')
  @HttpCode(HttpStatus.ACCEPTED)
  async approvePlan(
    @CurrentAuth() auth: AuthContext,
    @Param('runId', new ParseUUIDPipe()) runId: string,
  ) {
    const approved = await this.promptAgentService.approveRun(
      auth.organizationId,
      auth.userId,
      runId,
    );
    return { status: 'APPROVED', agentRunId: approved.id };
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post(':runId/reject')
  @HttpCode(HttpStatus.OK)
  async rejectPlan(
    @CurrentAuth() auth: AuthContext,
    @Param('runId', new ParseUUIDPipe()) runId: string,
  ) {
    const agentRun = await this.promptAgentService.rejectRun(
      auth.organizationId,
      auth.userId,
      runId,
    );
    return { agentRun };
  }
}
