/**
 * Mirrors Prisma models: Lead, LeadContact, LeadActivity, LeadSource, ScrapeJob, Template, ExportJob
 * (packages/database/prisma/models/{lead,lead-contact,lead-activity,lead-source,scrape-job,v11-models}.prisma)
 * NEVER import @prisma/client in apps/web.
 */
import { z } from 'zod';

export const emailValidationStatusSchema = z.enum([
  'VALID',
  'INVALID',
  'RISKY',
  'UNKNOWN',
]);
export type EmailValidationStatus = z.infer<typeof emailValidationStatusSchema>;

export const websiteClassSchema = z.enum([
  'NO_WEBSITE',
  'SOCIAL_ONLY',
  'BROKEN',
  'OUTDATED',
  'FUNCTIONAL',
]);
export type WebsiteClass = z.infer<typeof websiteClassSchema>;

export const leadStatusSchema = z.enum([
  'NEW',
  'READY',
  'ANALYZED',
  'QUALIFIED',
  'CONTACTED',
  'REPLIED',
  'CONVERTED',
  'NOT_INTERESTED',
  'INVALID',
  'EXCLUDED',
]);
export type LeadStatus = z.infer<typeof leadStatusSchema>;

export const fieldProvenanceSchema = z.object({
  source: z.string().optional().default('unknown'),
  confidence: z.number().min(0).max(1).nullable().optional().default(null),
  fetchedAt: z.string().nullable().optional().default(null),
});

export const websiteQualityChecksSchema = z.object({
  reachable: z.boolean().nullable().optional().default(null),
  hasHttps: z.boolean().nullable().optional().default(null),
  hasMobileViewport: z.boolean().nullable().optional().default(null),
  hasClearCta: z.boolean().nullable().optional().default(null),
  hasSeoMeta: z.boolean().nullable().optional().default(null),
  fastLoad: z.boolean().nullable().optional().default(null),
});
export type WebsiteQualityChecks = z.infer<typeof websiteQualityChecksSchema>;

export const emailCheckHistoryItemSchema = z.object({
  checkedAt: z.string(),
  status: emailValidationStatusSchema,
  reasonCode: z.string().nullable().optional().default(null),
  suggestion: z.string().nullable().optional().default(null),
});

export const auditFindingSchema = z.object({
  id: z.string().optional(),
  evidenceId: z.string().optional(),
  claim: z.string().default('Finding'),
  evidenceSnippet: z.string().nullable().optional().default(null),
  severity: z.enum(['high', 'medium', 'low']).optional().default('medium'),
});

export const websiteAuditSummarySchema = z.object({
  id: z.string(),
  url: z.string().nullable().optional().default(null),
  status: z.string().optional().default('COMPLETED'),
  performanceScore: z.number().nullable().optional().default(null),
  seoScore: z.number().nullable().optional().default(null),
  mobileFriendly: z.boolean().nullable().optional().default(null),
  hasHttps: z.boolean().nullable().optional().default(null),
  hasMobileViewport: z.boolean().nullable().optional().default(null),
  cleanedContentSummary: z.string().nullable().optional().default(null),
  findings: z
    .array(auditFindingSchema)
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  auditedAt: z.string().nullable().optional().default(null),
});
export type WebsiteAuditSummary = z.infer<typeof websiteAuditSummarySchema>;

export const leadSchema = z
  .object({
    id: z.string(),
    organizationId: z.string().optional(),
    businessName: z.string().nullable().optional().default('Unnamed business'),
    businessCategory: z.string().nullable().optional().default(null),
    category: z.string().nullable().optional().default(null),
    businessEmail: z.string().nullable().optional().default(null),
    email: z.string().nullable().optional().default(null),
    emailStatus: emailValidationStatusSchema.nullable().optional().default(null),
    emailReasonCode: z.string().nullable().optional().default(null),
    emailSuggestion: z.string().nullable().optional().default(null),
    emailSource: z.string().nullable().optional().default(null),
    emailCheckedAt: z.string().nullable().optional().default(null),
    businessPhone: z.string().nullable().optional().default(null),
    phone: z.string().nullable().optional().default(null),
    website: z.string().nullable().optional().default(null),
    websiteUrl: z.string().nullable().optional().default(null),
    websiteClass: websiteClassSchema.nullable().optional().default(null),
    websiteChecks: websiteQualityChecksSchema.nullable().optional().default(null),
    facebookUrl: z.string().nullable().optional().default(null),
    address: z.string().nullable().optional().default(null),
    city: z.string().nullable().optional().default(null),
    country: z.string().nullable().optional().default(null),
    status: z.string().nullable().optional().default('NEW'),
    sourceType: z.string().nullable().optional().default(null),
    importId: z.string().nullable().optional().default(null),
    searchRunId: z.string().nullable().optional().default(null),
    fieldSources: z.record(z.string(), fieldProvenanceSchema).nullable().optional().default(null),
    emailHistory: z.array(emailCheckHistoryItemSchema).nullable().optional().default([]),
    websiteAudits: z.array(websiteAuditSummarySchema).nullable().optional().default([]),
    createdAt: z.string().nullable().optional().default(null),
  })
  .transform((lead) => {
    const resolvedWebsite = lead.website ?? lead.websiteUrl ?? null;
    const resolvedEmail = lead.businessEmail ?? lead.email ?? null;
    const resolvedPhone = lead.businessPhone ?? lead.phone ?? null;
    const resolvedCategory = lead.businessCategory ?? lead.category ?? null;
    const derivedClass: WebsiteClass =
      lead.websiteClass ??
      (!resolvedWebsite
        ? lead.facebookUrl
          ? 'SOCIAL_ONLY'
          : 'NO_WEBSITE'
        : 'FUNCTIONAL');

    return {
      ...lead,
      businessName: lead.businessName || 'Unnamed business',
      website: resolvedWebsite,
      businessEmail: resolvedEmail,
      businessPhone: resolvedPhone,
      businessCategory: resolvedCategory,
      websiteClass: derivedClass,
      emailHistory: lead.emailHistory ?? [],
      websiteAudits: lead.websiteAudits ?? [],
    };
  });
export type LeadRecord = z.infer<typeof leadSchema>;

export const leadsListResponseSchema = z
  .union([
    z.array(leadSchema).transform((data) => ({
      data,
      meta: { total: data.length, page: 1, limit: Math.max(data.length, 20), totalPages: 1 },
    })),
    z.object({
      data: z.array(leadSchema).default([]),
      meta: z
        .object({
          total: z.number().default(0),
          page: z.number().default(1),
          limit: z.number().default(20),
          totalPages: z.number().default(1),
        })
        .optional()
        .default({ total: 0, page: 1, limit: 20, totalPages: 1 }),
    }),
  ]);
export type LeadsListResponse = z.infer<typeof leadsListResponseSchema>;

export const templateSchema = z.object({
  id: z.string(),
  name: z.string(),
  headers: z.array(z.string()).default([]),
  columnMapping: z.record(z.string(), z.string().nullable()).default({}),
  unsupportedColumns: z.array(z.string()).default([]),
  createdAt: z.string().nullable().optional().default(null),
});
export type TemplateRecord = z.infer<typeof templateSchema>;

export const templatesListSchema = z.union([
  z.array(templateSchema),
  z.object({ templates: z.array(templateSchema).default([]) }).transform((v) => v.templates),
  z.object({ data: z.array(templateSchema).default([]) }).transform((v) => v.data),
]);

export const exportJobSchema = z.object({
  id: z.string(),
  status: z.enum(['QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED']).default('QUEUED'),
  templateId: z.string().nullable().optional().default(null),
  templateName: z.string().nullable().optional().default(null),
  rowCount: z.number().default(0),
  selectedColumns: z.array(z.string()).default([]),
  downloadUrl: z.string().nullable().optional().default(null),
  downloadExpiresAt: z.string().nullable().optional().default(null),
  errorMessage: z.string().nullable().optional().default(null),
  createdAt: z.string().nullable().optional().default(null),
  completedAt: z.string().nullable().optional().default(null),
});
export type ExportJobRecord = z.infer<typeof exportJobSchema>;

export const exportJobsListSchema = z.union([
  z.array(exportJobSchema),
  z.object({ exports: z.array(exportJobSchema).default([]) }).transform((v) => v.exports),
  z.object({ data: z.array(exportJobSchema).default([]) }).transform((v) => v.data),
]);

export const importRunSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  status: z.enum(['QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED']).default('COMPLETED'),
  totalRows: z.number().default(0),
  validRows: z.number().default(0),
  duplicateRows: z.number().default(0),
  rejectedRows: z.number().default(0),
  createdAt: z.string().nullable().optional().default(null),
});
export type ImportRunRecord = z.infer<typeof importRunSchema>;

export const searchRunSchema = z.object({
  id: z.string(),
  area: z.string(),
  category: z.string(),
  keyword: z.string().nullable().optional().default(null),
  excludeFunctionalWebsites: z.boolean().default(true),
  status: z.enum(['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED']).default('COMPLETED'),
  progressPct: z.number().min(0).max(100).default(100),
  gridCellsTotal: z.number().default(9),
  gridCellsCompleted: z.number().default(9),
  foundCount: z.number().default(0),
  createdCount: z.number().default(0),
  skippedCount: z.number().default(0),
  createdAt: z.string().nullable().optional().default(null),
});
export type SearchRunRecord = z.infer<typeof searchRunSchema>;
