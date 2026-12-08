import { Logger } from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import IORedis from 'ioredis';
import * as crypto from 'node:crypto';
import * as path from 'node:path';
import {
  AgentRunStatus,
  EmailValidationStatus,
  ExportStatus,
  LeadStatus,
  Prisma,
  PrismaClient,
  VerificationStatus,
} from '@prisma/client';
import {
  AgentRunJobPayload,
  createBullRedisConnection,
  enqueueExportJob,
  ExportJobPayload,
  QUEUE_NAMES,
  UPSTASH_FRIENDLY_WORKER_OPTS,
} from '../common/queues/v11.queues';
import { withWorkspace } from '../prisma/tenant-prisma';
import {
  ExportTemplateSpec,
  generateLeadsXlsx,
} from '../modules/leads/services/xlsx-export.service';
import {
  analyzeEmailAddress,
  isValidationStale,
} from '../modules/leads/services/email-analyzer.service';
import {
  agentPlanSchema,
  FixedAgentTool,
  ValidatedAgentPlan,
} from '../modules/ai-writer/prompt-agent.service';
import { runPlacesGridDiscovery } from '../adapters/placesSearch.adapter';

const logger = new Logger('V11Workers');

export const STORAGE_EXPORTS_BASE_DIR =
  process.env.EXPORT_STORAGE_DIR ?? path.resolve(process.cwd(), 'storage', 'exports');

const MAX_EXPORT_ROWS = 10000;

interface ExportFilterSpec {
  validEmailOnly?: boolean;
  noWebsiteOnly?: boolean;
  status?: LeadStatus;
}

export function resolveWorkspaceExportDir(organizationId: string): string {
  const safeOrg = organizationId.replace(/[^a-zA-Z0-9_-]/g, '');
  const resolved = path.resolve(STORAGE_EXPORTS_BASE_DIR, safeOrg);
  if (!resolved.startsWith(STORAGE_EXPORTS_BASE_DIR + path.sep)) {
    throw new Error('Invalid workspace export directory');
  }
  return resolved;
}

// ───────────────────── 1. XLSX Export Worker ─────────────────────

export async function processV11ExportJob(
  prisma: PrismaClient,
  payload: ExportJobPayload,
): Promise<{ exportId: string; rowCount: number }> {
  const { workspaceId: organizationId, exportId } = payload;

  try {
    const exportRecord = await withWorkspace(prisma, organizationId, async (tx) => {
      const existing = await tx.exportJob.findFirst({
        where: { id: exportId, organizationId },
        include: { template: true },
      });
      if (!existing) {
        throw new Error('EXPORT_JOB_NOT_FOUND');
      }

      await tx.exportJob.updateMany({
        where: { id: existing.id, organizationId },
        data: { status: ExportStatus.PROCESSING, errorMessage: null },
      });

      return existing;
    });

    const filters = (exportRecord.filters ?? {}) as ExportFilterSpec;
    const where: Prisma.LeadWhereInput = {
      organizationId,
      deletedAt: null,
    };

    if (filters.validEmailOnly) {
      where.emailStatus = EmailValidationStatus.VALID;
    }
    if (filters.noWebsiteOnly) {
      where.OR = [{ website: null }, { website: '' }];
    }
    if (filters.status) {
      where.status = filters.status;
    }

    const leads = await withWorkspace(prisma, organizationId, (tx) =>
      tx.lead.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: MAX_EXPORT_ROWS,
      }),
    );

    const templateSpec: ExportTemplateSpec | undefined = exportRecord.template
      ? {
          headers: exportRecord.template.headers,
          columnMapping: (exportRecord.template.columnMapping ?? {}) as Record<
            string,
            string | null
          >,
        }
      : undefined;

    const exportDir = resolveWorkspaceExportDir(organizationId);
    const result = await generateLeadsXlsx({
      exportDir,
      exportId,
      leads,
      template: templateSpec,
      selectedColumns: exportRecord.selectedColumns,
    });

    await withWorkspace(prisma, organizationId, (tx) =>
      tx.exportJob.updateMany({
        where: { id: exportId, organizationId },
        data: {
          status: ExportStatus.COMPLETED,
          rowCount: result.rowCount,
          fileRef: result.filePath,
          completedAt: new Date(),
        },
      }),
    );

    return { exportId, rowCount: result.rowCount };
  } catch (err: any) {
    await withWorkspace(prisma, organizationId, (tx) =>
      tx.exportJob.updateMany({
        where: { id: exportId, organizationId },
        data: {
          status: ExportStatus.FAILED,
          errorMessage: err?.message?.slice(0, 300) ?? 'Export processing failed',
        },
      }),
    ).catch(() => undefined);
    throw err;
  }
}

// ───────────────────── 2. Bounded Agent Run Worker ─────────────────────

async function executeFixedTool(params: {
  prisma: PrismaClient;
  tool: FixedAgentTool;
  organizationId: string;
  userId: string | null;
  llmProvider: string;
  llmModel: string;
  plan: ValidatedAgentPlan;
  stepParams: Record<string, unknown>;
}): Promise<Record<string, unknown>> {
  const { prisma, tool, organizationId, userId, llmProvider, llmModel, plan } = params;

  switch (tool) {
    case 'search_places': {
      const location = plan.location ?? String(params.stepParams.location ?? '');
      const category = plan.category ?? String(params.stepParams.category ?? 'business');
      const subAreas = Array.isArray(params.stepParams.subAreas)
        ? params.stepParams.subAreas.filter((s): s is string => typeof s === 'string')
        : undefined;

      if (!location.trim()) {
        throw new Error('search_places requires a target location');
      }

      const discovery = await runPlacesGridDiscovery({
        prisma,
        workspaceId: organizationId,
        userId,
        location,
        category,
        subAreas,
        noWebsiteOnly: Boolean(plan.filters?.noWebsiteOnly),
        maxResults: plan.estimatedLeadCount || 60,
      });

      return {
        tool,
        status: 'completed',
        ...discovery,
      };
    }

    case 'read_excel': {
      return {
        tool,
        status: 'ok',
        note: 'Uses uploaded spreadsheet leads already ingested into this workspace.',
      };
    }

    case 'enrich_leads': {
      const leadsToEnrich = await withWorkspace(prisma, organizationId, (tx) =>
        tx.lead.findMany({
          where: { organizationId, deletedAt: null, website: { not: null } },
          select: { id: true, website: true },
          take: Math.min(plan.estimatedLeadCount || 50, 200),
        }),
      );
      return { tool, status: 'ok', candidateCount: leadsToEnrich.length };
    }

    case 'validate_emails': {
      const leads = await withWorkspace(prisma, organizationId, (tx) =>
        tx.lead.findMany({
          where: { organizationId, deletedAt: null, businessEmail: { not: null } },
          select: { id: true, businessEmail: true, emailCheckedAt: true },
          take: Math.min(plan.estimatedLeadCount || 100, 500),
        }),
      );

      const staleLeads = leads.filter((l) => isValidationStale(l.emailCheckedAt));
      const summary = { VALID: 0, INVALID: 0, RISKY: 0, UNKNOWN: 0 };

      for (const lead of staleLeads) {
        if (!lead.businessEmail) continue;
        const analysis = await analyzeEmailAddress(lead.businessEmail);
        summary[analysis.status] += 1;

        await withWorkspace(prisma, organizationId, (tx) =>
          tx.lead.updateMany({
            where: { id: lead.id, organizationId },
            data: {
              emailStatus: analysis.status,
              verificationStatus: analysis.status as unknown as VerificationStatus,
              emailReasonCode: analysis.reasonCode,
              emailSuggestion: analysis.suggestedCorrection,
              emailCheckedAt: analysis.checkedAt,
            },
          }),
        );
      }

      return {
        tool,
        status: 'ok',
        checked: staleLeads.length,
        summary,
      };
    }

    case 'export_excel': {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const isServerless =
        process.env.VERCEL === '1' ||
        process.env.DISABLE_BULLMQ_WORKERS === 'true' ||
        process.env.DISABLE_EMBEDDED_WORKERS === 'true' ||
        !process.env.REDIS_URL;

      const jobRecord = await withWorkspace(prisma, organizationId, (tx) =>
        tx.exportJob.create({
          data: {
            organizationId,
            createdById: userId,
            selectedColumns: plan.requestedColumns,
            filters: plan.filters as Prisma.InputJsonValue,
            status: isServerless ? ExportStatus.COMPLETED : ExportStatus.QUEUED,
            completedAt: isServerless ? new Date() : null,
            downloadTokenHash: tokenHash,
            downloadExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        }),
      );

      if (!isServerless) {
        await enqueueExportJob({ workspaceId: organizationId, exportId: jobRecord.id });
      }
      return {
        tool,
        status: isServerless ? 'completed' : 'queued',
        exportId: jobRecord.id,
        downloadUrl: `/api/exports/${jobRecord.id}/download?token=${rawToken}`,
      };
    }

    case 'draft_emails': {
      // Proposal v1.1 rule: NEVER send directly; create DRAFT records for human review only
      const leads = await withWorkspace(prisma, organizationId, async (tx) => {
        const eligible = await tx.lead.findMany({
          where: {
            organizationId,
            deletedAt: null,
            businessEmail: { not: null },
            emailStatus: EmailValidationStatus.VALID,
          },
          select: { id: true, businessName: true, businessCategory: true },
          take: Math.min(plan.estimatedLeadCount || 25, 100),
        });

        for (const lead of eligible) {
          await tx.draft.create({
            data: {
              organizationId,
              leadId: lead.id,
              llmProvider,
              llmModel,
              subject: `Partnership opportunity with ${lead.businessName}`,
              bodyText: `Hi ${lead.businessName} team,\n\nWe reviewed your profile and would love to share tailored outreach ideas.\n\nBest regards,\nMRM Team`,
              status: 'DRAFT',
            },
          });
        }

        return eligible;
      });

      return {
        tool,
        status: 'ready_for_draft_review',
        eligibleValidLeads: leads.length,
        draftsCreated: leads.length,
        sendTriggered: false,
      };
    }

    default: {
      // Exhaustiveness guard: blocks any tool outside the fixed 6-tool allowlist
      const _exhaustive: never = tool;
      throw new Error(`Disallowed tool requested: ${String(_exhaustive)}`);
    }
  }
}

export async function processV11AgentRunJob(
  prisma: PrismaClient,
  payload: AgentRunJobPayload,
): Promise<{ agentRunId: string; stepsExecuted: number }> {
  const { workspaceId: organizationId, agentRunId } = payload;

  try {
    // Defense-in-depth: ONLY execute runs that were explicitly APPROVED by a human
    const run = await withWorkspace(prisma, organizationId, async (tx) => {
      const existing = await tx.agentRun.findFirst({
        where: { id: agentRunId, organizationId },
      });
      if (!existing) {
        throw new Error('AGENT_RUN_NOT_FOUND');
      }
      if (existing.status !== AgentRunStatus.APPROVED || !existing.approvedAt) {
        throw new Error('AGENT_RUN_NOT_APPROVED');
      }

      await tx.agentRun.updateMany({
        where: { id: existing.id, organizationId },
        data: { status: AgentRunStatus.EXECUTING },
      });

      return existing;
    });

    const validatedPlan = agentPlanSchema.parse(run.parsedPlan);
    const stepResults: Record<string, unknown>[] = [];

    for (const step of validatedPlan.steps) {
      const outcome = await executeFixedTool({
        prisma,
        tool: step.tool,
        organizationId,
        userId: run.createdById,
        llmProvider: run.llmProvider,
        llmModel: run.llmModel,
        plan: validatedPlan,
        stepParams: step.params,
      });
      stepResults.push(outcome);
    }

    await withWorkspace(prisma, organizationId, (tx) =>
      tx.agentRun.updateMany({
        where: { id: run.id, organizationId },
        data: {
          status: AgentRunStatus.COMPLETED,
          executionSummary: {
            completedAt: new Date().toISOString(),
            steps: stepResults,
          } as Prisma.InputJsonValue,
        },
      }),
    );

    return { agentRunId, stepsExecuted: stepResults.length };
  } catch (err: any) {
    await withWorkspace(prisma, organizationId, (tx) =>
      tx.agentRun.updateMany({
        where: { id: agentRunId, organizationId },
        data: {
          status: AgentRunStatus.FAILED,
          executionSummary: {
            failedAt: new Date().toISOString(),
            error: err?.message?.slice(0, 300) ?? 'Agent execution failed',
          } as Prisma.InputJsonValue,
        },
      }),
    ).catch(() => undefined);
    throw err;
  }
}

// ───────────────────── 3. Start & Graceful Shutdown ─────────────────────

let exportWorker: Worker<ExportJobPayload> | null = null;
let agentWorker: Worker<AgentRunJobPayload> | null = null;
let exportWorkerConn: IORedis | null = null;
let agentWorkerConn: IORedis | null = null;

export function startV11Workers(prisma: PrismaClient): {
  exportWorker: Worker<ExportJobPayload> | null;
  agentWorker: Worker<AgentRunJobPayload> | null;
} {
  if (process.env.DISABLE_BULLMQ_WORKERS === 'true') {
    return { exportWorker: null, agentWorker: null };
  }

  if (!exportWorker) {
    exportWorkerConn = createBullRedisConnection();
    exportWorker = new Worker<ExportJobPayload>(
      QUEUE_NAMES.EXPORTS,
      async (job: Job<ExportJobPayload>) => processV11ExportJob(prisma, job.data),
      {
        connection: exportWorkerConn as any,
        ...UPSTASH_FRIENDLY_WORKER_OPTS,
      },
    );
    exportWorker.on('failed', (job, err) => {
      logger.warn(`[EXPORT_WORKER_FAILED] jobId=${job?.id ?? 'unknown'} error=${err.message}`);
    });
    exportWorker.on('error', (err) => {
      logger.warn(`Export worker error: ${err?.message || 'unknown'}`);
    });
  }

  if (!agentWorker) {
    agentWorkerConn = createBullRedisConnection();
    agentWorker = new Worker<AgentRunJobPayload>(
      QUEUE_NAMES.AGENT_RUNS,
      async (job: Job<AgentRunJobPayload>) => processV11AgentRunJob(prisma, job.data),
      {
        connection: agentWorkerConn as any,
        ...UPSTASH_FRIENDLY_WORKER_OPTS,
      },
    );
    agentWorker.on('failed', (job, err) => {
      logger.warn(`[AGENT_WORKER_FAILED] jobId=${job?.id ?? 'unknown'} error=${err.message}`);
    });
    agentWorker.on('error', (err) => {
      logger.warn(`Agent worker error: ${err?.message || 'unknown'}`);
    });
  }

  logger.log(
    `v1.1 BullMQ workers started (${QUEUE_NAMES.EXPORTS}, ${QUEUE_NAMES.AGENT_RUNS})`,
  );

  return { exportWorker, agentWorker };
}

export async function stopV11Workers(): Promise<void> {
  await Promise.allSettled([
    exportWorker?.close(),
    agentWorker?.close(),
    exportWorkerConn?.quit(),
    agentWorkerConn?.quit(),
  ]);
  exportWorker = null;
  agentWorker = null;
  exportWorkerConn = null;
  agentWorkerConn = null;
}
