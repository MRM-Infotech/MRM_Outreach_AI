/**
 * Mirrors Prisma models: EmailLog, Draft, Campaign, CampaignRecipient, SendingAccount,
 * Suppression, EmailEvent, AgentRun, AuditLog, UsageRecord, AutomationJob, ServiceOffering
 * NEVER import @prisma/client in apps/web.
 */
import { z } from 'zod';
import { auditFindingSchema, emailValidationStatusSchema } from './leads.contract';

export const draftItemSchema = z.object({
  id: z.string(),
  leadId: z.string().optional(),
  campaignId: z.string().nullable().optional().default(null),
  subject: z.string().default('(No subject)'),
  bodyText: z.string().optional(),
  body: z.string().optional(),
  status: z
    .enum(['DRAFT', 'APPROVED', 'REJECTED', 'BLOCKED', 'ARCHIVED', 'SENT'])
    .default('DRAFT'),
  blockedReason: z.string().nullable().optional().default(null),
  llmProvider: z.string().nullable().optional().default('gemini'),
  llmModel: z.string().nullable().optional().default('gemini-2.5-flash'),
  lead: z
    .object({
      id: z.string().optional(),
      businessName: z.string().nullable().optional().default('Lead'),
      businessEmail: z.string().nullable().optional().default(null),
      email: z.string().nullable().optional(),
      emailStatus: emailValidationStatusSchema.nullable().optional().default(null),
      website: z.string().nullable().optional().default(null),
      city: z.string().nullable().optional().default(null),
    })
    .nullable()
    .optional()
    .default(null),
  auditEvidence: z.array(auditFindingSchema).optional().default([]),
  createdAt: z.string().nullable().optional().default(null),
});
export type DraftItem = z.infer<typeof draftItemSchema>;

export const draftSettingsSchema = z.object({
  tone: z.enum(['professional', 'friendly', 'direct', 'consultative']).default('consultative'),
  language: z.string().default('English'),
  length: z.enum(['short', 'medium', 'detailed']).default('short'),
  signature: z.string().default('Best regards,\nMRM Infotech Team'),
  offeredServices: z.array(z.string()).default(['Website Redesign', 'Local SEO']),
});
export type DraftSettings = z.infer<typeof draftSettingsSchema>;

export const deliveryEventSchema = z.object({
  id: z.string(),
  campaignId: z.string().optional(),
  leadEmail: z.string(),
  leadName: z.string().optional().default('Recipient'),
  type: z.enum(['SENT', 'DELIVERED', 'OPENED', 'BOUNCED', 'COMPLAINT', 'UNSUBSCRIBED', 'FAILED']),
  detail: z.string().nullable().optional().default(null),
  occurredAt: z.string(),
});
export type DeliveryEventRecord = z.infer<typeof deliveryEventSchema>;

export const campaignSchema = z.object({
  id: z.string(),
  name: z.string().default('Untitled Campaign'),
  description: z.string().nullable().optional().default(null),
  status: z
    .enum(['DRAFT', 'SCHEDULED', 'RUNNING', 'PAUSED', 'COMPLETED', 'FAILED', 'CANCELLED', 'ACTIVE'])
    .default('DRAFT'),
  dailyLimit: z.number().default(50),
  timezone: z.string().optional().default('Asia/Dhaka'),
  sendWindow: z.string().optional().default('09:00 - 17:00'),
  senderIdentity: z.string().nullable().optional().default(null),
  trackOpens: z.boolean().optional().default(false),
  trackClicks: z.boolean().optional().default(false),
  sentCount: z.number().optional().default(0),
  deliveredCount: z.number().optional().default(0),
  hardBounceCount: z.number().optional().default(0),
  complaintCount: z.number().optional().default(0),
  unsubscribeCount: z.number().optional().default(0),
  autoPauseReason: z.string().nullable().optional().default(null),
  createdAt: z.string().nullable().optional().default(null),
});
export type CampaignRecord = z.infer<typeof campaignSchema>;

export const campaignsListSchema = z.union([
  z.array(campaignSchema),
  z.object({ campaigns: z.array(campaignSchema).default([]) }).transform((v) => v.campaigns),
  z.object({ data: z.array(campaignSchema).default([]) }).transform((v) => v.data),
]);

export const sendingDomainSchema = z.object({
  id: z.string(),
  domain: z.string(),
  fromEmail: z.string(),
  fromName: z.string().default('MRM Outreach'),
  spfStatus: z.enum(['PASS', 'FAIL', 'PENDING']).default('PENDING'),
  dkimStatus: z.enum(['PASS', 'FAIL', 'PENDING']).default('PENDING'),
  dmarcStatus: z.enum(['PASS', 'FAIL', 'PENDING']).default('PENDING'),
  warmupStage: z.string().default('Stage 1 (25/day)'),
  dailyCap: z.number().default(50),
  usedToday: z.number().default(0),
  lastCheckedAt: z.string().nullable().optional().default(null),
});
export type SendingDomainRecord = z.infer<typeof sendingDomainSchema>;

export const suppressionSchema = z.object({
  id: z.string(),
  email: z.string().optional(),
  normalizedEmail: z.string(),
  reason: z.string().default('MANUAL'),
  details: z.string().nullable().optional().default(null),
  createdAt: z.string().nullable().optional().default(null),
});
export type SuppressionRecord = z.infer<typeof suppressionSchema>;

export const suppressionsResponseSchema = z.union([
  z.array(suppressionSchema).transform((entries) => ({ entries })),
  z.object({ entries: z.array(suppressionSchema).default([]) }),
  z
    .object({ suppressions: z.array(suppressionSchema).default([]) })
    .transform((v) => ({ entries: v.suppressions })),
  z
    .object({ data: z.array(suppressionSchema).default([]) })
    .transform((v) => ({ entries: v.data })),
]);

export const agentStepSchema = z.object({
  tool: z.string(),
  description: z.string().optional().default(''),
  status: z.string().optional(),
  params: z.record(z.string(), z.unknown()).optional(),
});

export const agentRunSchema = z.object({
  id: z.string(),
  prompt: z.string(),
  llmProvider: z.string().optional().default('gemini'),
  llmModel: z.string().optional().default('gemini-2.5-flash'),
  status: z
    .enum([
      'AWAITING_APPROVAL',
      'NEEDS_CLARIFICATION',
      'APPROVED',
      'EXECUTING',
      'COMPLETED',
      'REJECTED',
      'FAILED',
    ])
    .default('AWAITING_APPROVAL'),
  estimatedLeadCount: z.number().optional().default(0),
  estimatedCostUsd: z.coerce.number().optional().default(0),
  unsupportedFields: z.array(z.string()).optional().default([]),
  clarifyingQuestion: z.string().nullable().optional().default(null),
  parsedPlan: z
    .object({
      location: z.string().nullable().optional(),
      category: z.string().nullable().optional(),
      steps: z.array(agentStepSchema).default([]),
      requestedColumns: z.array(z.string()).optional().default([]),
    })
    .nullable()
    .optional()
    .default(null),
  executionSummary: z
    .object({
      steps: z
        .array(
          z.object({
            tool: z.string(),
            status: z.string().optional(),
            downloadUrl: z.string().nullable().optional(),
            checked: z.number().optional(),
            eligibleValidLeads: z.number().optional(),
            note: z.string().optional(),
          }),
        )
        .optional()
        .default([]),
    })
    .nullable()
    .optional()
    .default(null),
  createdAt: z.string().nullable().optional().default(null),
});
export type AgentRunRecord = z.infer<typeof agentRunSchema>;

export const agentRunsListSchema = z.union([
  z.array(agentRunSchema),
  z.object({ runs: z.array(agentRunSchema).default([]) }).transform((v) => v.runs),
  z.object({ data: z.array(agentRunSchema).default([]) }).transform((v) => v.data),
]);

export const jobItemSchema = z.object({
  id: z.string(),
  queue: z.string(),
  name: z.string(),
  status: z.enum(['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'DEAD']).default('QUEUED'),
  attempts: z.number().default(0),
  errorMessage: z.string().nullable().optional().default(null),
  createdAt: z.string(),
});
export type JobItemRecord = z.infer<typeof jobItemSchema>;

export const auditLogSchema = z.object({
  id: z.string(),
  action: z.string(),
  actorEmail: z.string().nullable().optional().default(null),
  entityType: z.string().nullable().optional().default(null),
  entityId: z.string().nullable().optional().default(null),
  createdAt: z.string(),
});
export type AuditLogRecord = z.infer<typeof auditLogSchema>;

export const apiKeySchema = z.object({
  id: z.string(),
  name: z.string(),
  prefix: z.string(),
  last4: z.string(),
  scopes: z.array(z.string()).default([]),
  createdAt: z.string(),
  revokedAt: z.string().nullable().optional().default(null),
});
export type ApiKeyRecord = z.infer<typeof apiKeySchema>;

export const usageSummarySchema = z.object({
  llmCostUsd: z.number().default(0),
  llmMonthlyCapUsd: z.number().default(25),
  emailsSentToday: z.number().default(0),
  dailySendCap: z.number().default(200),
  bounceRatePct: z.number().default(0),
  complaintRatePct: z.number().default(0),
  activeUsersCount: z.number().default(1),
});
export type UsageSummary = z.infer<typeof usageSummarySchema>;
