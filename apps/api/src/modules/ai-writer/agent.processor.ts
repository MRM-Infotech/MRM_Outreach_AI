import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import IORedis from 'ioredis';
import * as crypto from 'node:crypto';
import { AgentRunStatus, ExportStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { QUEUE_NAMES, QueueService } from '../../common/queues/queue.service';
import { agentPlanSchema, FixedAgentTool } from './prompt-agent.service';
import { EmailAnalyzerService } from '../leads/services/email-analyzer.service';

interface AgentRunJobPayload {
  organizationId: string;
  agentRunId: string;
}

@Injectable()
export class AgentProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AgentProcessor.name);
  private worker: Worker<AgentRunJobPayload> | null = null;
  private conn: IORedis | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly queueService: QueueService,
    private readonly emailAnalyzer: EmailAnalyzerService,
  ) {}

  onModuleInit() {
    if (process.env.DISABLE_BULLMQ_WORKERS === 'true') {
      return;
    }

    this.conn = this.queueService.createRedisConnection();
    this.worker = new Worker<AgentRunJobPayload>(
      QUEUE_NAMES.AGENT_RUNS,
      async (job) => this.handleAgentRun(job),
      {
        connection: this.conn as any,
        concurrency: 2,
      },
    );
    this.worker.on('error', (err) => {
      this.logger.warn(`Agent worker error: ${err?.message || 'unknown'}`);
    });
  }

  async onModuleDestroy() {
    await this.worker?.close().catch(() => undefined);
    await this.conn?.quit().catch(() => undefined);
  }

  async handleAgentRun(job: Job<AgentRunJobPayload>) {
    const { organizationId, agentRunId } = job.data;

    const run = await this.prisma.withWorkspace(organizationId, async (tx) => {
      const found = await tx.agentRun.findFirst({
        where: { id: agentRunId, organizationId },
      });
      if (!found || found.status !== AgentRunStatus.APPROVED) {
        return null;
      }

      await tx.agentRun.updateMany({
        where: { id: agentRunId, organizationId },
        data: { status: AgentRunStatus.EXECUTING },
      });

      return found;
    });

    if (!run) return;

    try {
      const plan = agentPlanSchema.parse(run.parsedPlan);
      const stepResults: Array<{ tool: FixedAgentTool; outcome: Record<string, unknown> }> = [];

      for (const step of plan.steps) {
        switch (step.tool) {
          case 'validate_emails': {
            const summary = await this.emailAnalyzer.validateWorkspaceLeads(organizationId);
            stepResults.push({ tool: step.tool, outcome: summary });
            break;
          }
          case 'export_excel': {
            const rawToken = crypto.randomBytes(32).toString('hex');
            const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
            const exportJob = await this.prisma.withWorkspace(organizationId, (tx) =>
              tx.exportJob.create({
                data: {
                  organizationId,
                  createdById: run.createdById,
                  filters: plan.filters as any,
                  selectedColumns: plan.requestedColumns,
                  status: ExportStatus.QUEUED,
                  downloadTokenHash: tokenHash,
                  downloadExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
                },
              }),
            );
            await this.queueService.enqueueExportJob({
              organizationId,
              exportId: exportJob.id,
            });
            stepResults.push({
              tool: step.tool,
              outcome: { exportId: exportJob.id, status: 'QUEUED' },
            });
            break;
          }
          case 'draft_emails': {
            // Prepare DRAFT records for human review — NEVER send unattended
            const draftCount = await this.prisma.withWorkspace(organizationId, async (tx) => {
              const leads = await tx.lead.findMany({
                where: {
                  organizationId,
                  deletedAt: null,
                  ...(plan.filters.validEmailOnly ? { emailStatus: 'VALID' } : {}),
                },
                take: 25,
              });
              for (const lead of leads) {
                await tx.draft.create({
                  data: {
                    organizationId,
                    leadId: lead.id,
                    llmProvider: run.llmProvider,
                    llmModel: run.llmModel,
                    subject: `Partnership opportunity with ${lead.businessName}`,
                    bodyText: `Hi ${lead.businessName} team,\n\nWe reviewed your profile and would love to share tailored outreach ideas.\n\nBest regards,\nMRM Team`,
                    status: 'DRAFT',
                  },
                });
              }
              return leads.length;
            });
            stepResults.push({
              tool: step.tool,
              outcome: { draftsCreated: draftCount },
            });
            break;
          }
          case 'search_places':
          case 'read_excel':
          case 'enrich_leads': {
            stepResults.push({
              tool: step.tool,
              outcome: { queued: true, note: `${step.tool} step recorded for workspace pipeline` },
            });
            break;
          }
        }
      }

      await this.prisma.withWorkspace(organizationId, (tx) =>
        tx.agentRun.updateMany({
          where: { id: agentRunId, organizationId },
          data: {
            status: AgentRunStatus.COMPLETED,
            executionSummary: { steps: stepResults } as any,
          },
        }),
      );
    } catch {
      await this.prisma.withWorkspace(organizationId, (tx) =>
        tx.agentRun.updateMany({
          where: { id: agentRunId, organizationId },
          data: { status: AgentRunStatus.FAILED },
        }),
      );
    }
  }
}
