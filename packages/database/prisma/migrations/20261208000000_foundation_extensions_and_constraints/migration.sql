-- Migration: Foundation PostgreSQL extensions, partial unique indexes, and CHECK constraints
-- Idempotent so it applies safely on fresh or existing Neon / PostgreSQL databases.
-- NOTE: Row-Level Security enforcement is handled in Step 2 (see docs/db-roles.sql for role setup).

-- 1. Useful PostgreSQL extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. Partial unique indexes for active (non-deleted) tenant-scoped records
DO $$
BEGIN
  IF to_regclass('public.leads') IS NOT NULL THEN
    -- Prevent duplicate active emails per workspace while allowing soft-deleted rows
    EXECUTE '
      CREATE UNIQUE INDEX IF NOT EXISTS leads_active_org_email_uidx
        ON public.leads ("organizationId", "normalizedEmail")
        WHERE "deletedAt" IS NULL AND "normalizedEmail" IS NOT NULL
    ';

    -- Prevent duplicate active domains per workspace while allowing soft-deleted rows
    EXECUTE '
      CREATE UNIQUE INDEX IF NOT EXISTS leads_active_org_domain_uidx
        ON public.leads ("organizationId", "normalizedDomain")
        WHERE "deletedAt" IS NULL AND "normalizedDomain" IS NOT NULL
    ';

    -- Trigram index to accelerate case-insensitive business name searches
    EXECUTE '
      CREATE INDEX IF NOT EXISTS leads_business_name_trgm_idx
        ON public.leads USING gin ("normalizedBusinessName" gin_trgm_ops)
    ';
  END IF;

  IF to_regclass('public.export_jobs') IS NOT NULL THEN
    -- Ensure active download token hashes are unique when present
    EXECUTE '
      CREATE UNIQUE INDEX IF NOT EXISTS export_jobs_active_token_uidx
        ON public.export_jobs ("downloadTokenHash")
        WHERE "downloadTokenHash" IS NOT NULL
    ';
  END IF;
END $$;

-- 3. Domain integrity CHECK constraints (idempotent)
DO $$
BEGIN
  IF to_regclass('public.campaigns') IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_daily_limit_positive_chk'
    ) THEN
      ALTER TABLE public.campaigns
        ADD CONSTRAINT campaigns_daily_limit_positive_chk
        CHECK ("dailyLimit" >= 1 AND "dailyLimit" <= 10000);
    END IF;
  END IF;

  IF to_regclass('public.export_jobs') IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'export_jobs_row_count_nonneg_chk'
    ) THEN
      ALTER TABLE public.export_jobs
        ADD CONSTRAINT export_jobs_row_count_nonneg_chk
        CHECK ("rowCount" >= 0);
    END IF;
  END IF;

  IF to_regclass('public.agent_runs') IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'agent_runs_estimates_nonneg_chk'
    ) THEN
      ALTER TABLE public.agent_runs
        ADD CONSTRAINT agent_runs_estimates_nonneg_chk
        CHECK ("estimatedLeadCount" >= 0 AND "estimatedCostUsd" >= 0);
    END IF;
  END IF;

  IF to_regclass('public.website_audits') IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'website_audits_scores_range_chk'
    ) THEN
      ALTER TABLE public.website_audits
        ADD CONSTRAINT website_audits_scores_range_chk
        CHECK (
          ("performanceScore" IS NULL OR ("performanceScore" >= 0 AND "performanceScore" <= 100))
          AND ("seoScore" IS NULL OR ("seoScore" >= 0 AND "seoScore" <= 100))
        );
    END IF;
  END IF;
END $$;
