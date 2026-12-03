-- Migration: Schema hardening + PostgreSQL Row-Level Security (RLS)
-- Compatible with Neon PgBouncer transaction pooling via transaction-local set_config(..., true)

-- 1. Enum additions
ALTER TYPE "MessageStatus" ADD VALUE IF NOT EXISTS 'SUPPRESSED';
ALTER TYPE "SuppressionReason" ADD VALUE IF NOT EXISTS 'SES_COMPLAINT';

-- 2. ScrapeJob idempotency and counters
ALTER TABLE "scrape_jobs"
  ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT,
  ADD COLUMN IF NOT EXISTS "targetUrls" JSONB,
  ADD COLUMN IF NOT EXISTS "foundCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "createdCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "skippedCount" INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS "scrape_jobs_organizationId_idempotencyKey_key"
  ON "scrape_jobs"("organizationId", "idempotencyKey");

-- 3. Webhook deduplication table
CREATE TABLE IF NOT EXISTS "webhook_events" (
  "id" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "externalEventId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "payload" JSONB,
  "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "webhook_events_provider_externalEventId_key"
  ON "webhook_events"("provider", "externalEventId");
CREATE INDEX IF NOT EXISTS "webhook_events_provider_idx" ON "webhook_events"("provider");
CREATE INDEX IF NOT EXISTS "webhook_events_processedAt_idx" ON "webhook_events"("processedAt");

-- 4. Enable & enforce Row-Level Security across all organization-scoped tables
DO $$
DECLARE
  tbl TEXT;
  org_tables TEXT[] := ARRAY[
    'ai_analyses',
    'audit_logs',
    'automation_jobs',
    'campaign_recipients',
    'campaigns',
    'email_drafts',
    'email_events',
    'email_templates',
    'lead_contacts',
    'lead_notes',
    'lead_tags',
    'leads',
    'saved_views',
    'scrape_jobs',
    'sending_accounts',
    'service_offerings',
    'smtp_accounts',
    'suppressions',
    'usage_records',
    'website_audits'
  ];
BEGIN
  FOREACH tbl IN ARRAY org_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I
       USING ("organizationId" = current_setting(''app.current_workspace_id'', true))
       WITH CHECK ("organizationId" = current_setting(''app.current_workspace_id'', true))',
      tbl
    );
  END LOOP;
END $$;

-- 5. Memberships: allow workspace context OR authenticated user context (for login/profile)
ALTER TABLE "memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "memberships" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "memberships";
CREATE POLICY tenant_isolation_policy ON "memberships"
  USING (
    "organizationId" = current_setting('app.current_workspace_id', true)
    OR "userId" = current_setting('app.current_user_id', true)
  )
  WITH CHECK ("organizationId" = current_setting('app.current_workspace_id', true));

-- 6. Unsubscribe tokens: allow workspace context OR narrow single-token hash lookup
ALTER TABLE "unsubscribe_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "unsubscribe_tokens" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "unsubscribe_tokens";
CREATE POLICY tenant_isolation_policy ON "unsubscribe_tokens"
  USING (
    "organizationId" = current_setting('app.current_workspace_id', true)
    OR "tokenHash" = current_setting('app.unsubscribe_token_hash', true)
  )
  WITH CHECK ("organizationId" = current_setting('app.current_workspace_id', true));

-- 7. Email messages & email logs: allow workspace context OR narrow providerMessageId / trackingId lookup
ALTER TABLE "email_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_messages" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "email_messages";
CREATE POLICY tenant_isolation_policy ON "email_messages"
  USING (
    "organizationId" = current_setting('app.current_workspace_id', true)
    OR "providerMessageId" = current_setting('app.ses_message_id', true)
  )
  WITH CHECK ("organizationId" = current_setting('app.current_workspace_id', true));

ALTER TABLE "email_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_logs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "email_logs";
CREATE POLICY tenant_isolation_policy ON "email_logs"
  USING (
    "organizationId" = current_setting('app.current_workspace_id', true)
    OR "trackingId" = current_setting('app.email_tracking_id', true)
  )
  WITH CHECK ("organizationId" = current_setting('app.current_workspace_id', true));
