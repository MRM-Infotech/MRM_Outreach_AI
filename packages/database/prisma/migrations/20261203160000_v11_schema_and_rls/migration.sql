<<<<<<< HEAD
=======
-- Migration: v1.1 schema additions + PostgreSQL RLS policies

-- 1. Enums
ALTER TYPE "LeadStatus" ADD VALUE IF NOT EXISTS 'EXCLUDED';

DO $$ BEGIN
  CREATE TYPE "EmailValidationStatus" AS ENUM ('VALID', 'INVALID', 'RISKY', 'UNKNOWN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "EmailSource" AS ENUM ('UPLOADED', 'CONTACT_PAGE', 'ENRICHMENT_API', 'MANUAL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "CampaignLeadStatus" AS ENUM ('DRAFTED', 'APPROVED', 'SENDING', 'SENT', 'FAILED', 'BOUNCED', 'UNSUBSCRIBED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "ExportStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "AgentRunStatus" AS ENUM ('AWAITING_APPROVAL', 'NEEDS_CLARIFICATION', 'APPROVED', 'EXECUTING', 'COMPLETED', 'REJECTED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Lead v1.1 columns + indexes
ALTER TABLE "leads"
  ADD COLUMN IF NOT EXISTS "scrapeJobId" TEXT,
  ADD COLUMN IF NOT EXISTS "createdById" TEXT,
  ADD COLUMN IF NOT EXISTS "firstName" TEXT,
  ADD COLUMN IF NOT EXISTS "lastName" TEXT,
  ADD COLUMN IF NOT EXISTS "address" TEXT,
  ADD COLUMN IF NOT EXISTS "socialLinks" JSONB,
  ADD COLUMN IF NOT EXISTS "emailStatus" "EmailValidationStatus",
  ADD COLUMN IF NOT EXISTS "emailReasonCode" TEXT,
  ADD COLUMN IF NOT EXISTS "emailSuggestion" TEXT,
  ADD COLUMN IF NOT EXISTS "emailSource" "EmailSource",
  ADD COLUMN IF NOT EXISTS "emailCheckedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "fieldSources" JSONB,
  ADD COLUMN IF NOT EXISTS "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE UNIQUE INDEX IF NOT EXISTS "leads_id_organizationId_key" ON "leads"("id", "organizationId");
CREATE UNIQUE INDEX IF NOT EXISTS "leads_organizationId_normalizedEmail_key" ON "leads"("organizationId", "normalizedEmail");
CREATE INDEX IF NOT EXISTS "leads_organizationId_emailStatus_idx" ON "leads"("organizationId", "emailStatus");

-- 3. WebsiteAudit v1.1 columns
ALTER TABLE "website_audits"
  ADD COLUMN IF NOT EXISTS "llmProvider" TEXT,
  ADD COLUMN IF NOT EXISTS "llmModel" TEXT,
  ADD COLUMN IF NOT EXISTS "cleanedContentSummary" TEXT,
  ADD COLUMN IF NOT EXISTS "findings" JSONB,
  ADD COLUMN IF NOT EXISTS "hasMobileViewport" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "hasHttps" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "auditedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS "website_audits_organizationId_leadId_auditedAt_idx"
  ON "website_audits"("organizationId", "leadId", "auditedAt" DESC);

-- 4. New v1.1 tables: templates, export_jobs, drafts, agent_runs
CREATE TABLE IF NOT EXISTS "templates" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "createdById" TEXT,
  "name" TEXT NOT NULL,
  "headers" TEXT[] NOT NULL,
  "columnMapping" JSONB NOT NULL,
  "unsupportedColumns" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "templates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "templates_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "templates_id_organizationId_key" ON "templates"("id", "organizationId");
CREATE INDEX IF NOT EXISTS "templates_organizationId_createdAt_idx" ON "templates"("organizationId", "createdAt" DESC);

CREATE TABLE IF NOT EXISTS "export_jobs" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "createdById" TEXT,
  "templateId" TEXT,
  "status" "ExportStatus" NOT NULL DEFAULT 'QUEUED',
  "filters" JSONB,
  "selectedColumns" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "rowCount" INTEGER NOT NULL DEFAULT 0,
  "fileRef" TEXT,
  "downloadTokenHash" TEXT,
  "downloadExpiresAt" TIMESTAMP(3),
  "errorMessage" TEXT,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "export_jobs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "export_jobs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "export_jobs_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "templates"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "export_jobs_downloadTokenHash_key" ON "export_jobs"("downloadTokenHash");
CREATE INDEX IF NOT EXISTS "export_jobs_organizationId_status_createdAt_idx" ON "export_jobs"("organizationId", "status", "createdAt" DESC);

CREATE TABLE IF NOT EXISTS "drafts" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "campaignId" TEXT,
  "leadId" TEXT NOT NULL,
  "llmProvider" TEXT NOT NULL,
  "llmModel" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "bodyText" TEXT NOT NULL,
  "status" "DraftStatus" NOT NULL DEFAULT 'DRAFT',
  "approvedById" TEXT,
  "approvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "drafts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "drafts_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "drafts_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "drafts_organizationId_status_createdAt_idx" ON "drafts"("organizationId", "status", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "drafts_organizationId_leadId_idx" ON "drafts"("organizationId", "leadId");

CREATE TABLE IF NOT EXISTS "agent_runs" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "createdById" TEXT,
  "prompt" TEXT NOT NULL,
  "llmProvider" TEXT NOT NULL,
  "llmModel" TEXT NOT NULL,
  "parsedPlan" JSONB NOT NULL,
  "estimatedLeadCount" INTEGER NOT NULL DEFAULT 0,
  "estimatedCostUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
  "unsupportedFields" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "clarifyingQuestion" TEXT,
  "status" "AgentRunStatus" NOT NULL DEFAULT 'AWAITING_APPROVAL',
  "approvedById" TEXT,
  "approvedAt" TIMESTAMP(3),
  "executionSummary" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "agent_runs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "agent_runs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "agent_runs_organizationId_status_createdAt_idx" ON "agent_runs"("organizationId", "status", "createdAt" DESC);

-- 5. Enable & force RLS on all new/updated workspace-scoped tables
DO $$
DECLARE
  tbl TEXT;
  v11_tables TEXT[] := ARRAY['templates', 'export_jobs', 'website_audits', 'drafts', 'agent_runs'];
BEGIN
  FOREACH tbl IN ARRAY v11_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON public.%I', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON public.%I
       USING ("organizationId" = NULLIF(current_setting(''app.current_workspace_id'', true), ''''))
       WITH CHECK ("organizationId" = NULLIF(current_setting(''app.current_workspace_id'', true), ''''))',
      tbl
    );
  END LOOP;
END $$;
>>>>>>> 683c99d (Add BullMQ workers for XLSX exports and approved v1.1 agent runs)
