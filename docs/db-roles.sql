-- ============================================================================
-- MRM_Outreach_AI — Least-Privilege Database Roles (Neon PostgreSQL / Postgres 16)
-- ============================================================================
-- Purpose:
--   1. Separate the migration role (`mrm_migrator`, used by DIRECT_URL) from
--      the runtime application role (`mrm_app_user`, used by pooled DATABASE_URL).
--   2. Ensure `mrm_app_user` has NOBYPASSRLS and NO DDL privileges (cannot DROP
--      or ALTER tables, and cannot bypass PostgreSQL Row-Level Security).
--   3. Provide the RLS policy structure ready to activate and test in Step 2.
--
-- HOW TO APPLY ON NEON POSTGRESQL:
--   1. Open the Neon Console -> Roles -> create two roles (or run this script
--      connected as the Neon project owner / `neondb_owner` via psql):
--        - `mrm_migrator` (owns schema/tables, runs `prisma migrate deploy`)
--        - `mrm_app_user` (runtime app role with NOBYPASSRLS)
--   2. Replace the placeholder passwords below BEFORE executing (never commit
--      real passwords to Git).
--   3. Set environment variables:
--        - DIRECT_URL   = postgresql://mrm_migrator:<MIGRATOR_PASS>@<ep-direct>.neon.tech/neondb?sslmode=require
--        - DATABASE_URL = postgresql://mrm_app_user:<APP_PASS>@<ep-pooler>.neon.tech/neondb?sslmode=require
--   4. The Python worker (`apps/worker`) MUST NOT receive either connection string.
-- ============================================================================

-- 1. Create roles if they do not exist (run as DB owner / superuser on local Postgres;
--    on Neon, create roles in Neon Console first, then run the GRANT statements below).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mrm_migrator') THEN
    CREATE ROLE mrm_migrator
      LOGIN
      PASSWORD 'CHANGE_ME_STRONG_MIGRATOR_PASSWORD'
      NOSUPERUSER
      NOCREATEDB
      NOCREATEROLE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mrm_app_user') THEN
    CREATE ROLE mrm_app_user
      LOGIN
      PASSWORD 'CHANGE_ME_STRONG_APP_PASSWORD'
      NOSUPERUSER
      NOCREATEDB
      NOCREATEROLE
      NOBYPASSRLS;
  END IF;
END $$;

-- 2. Lock down default PUBLIC schema permissions
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

-- 3. Grant migration role DDL + DML privileges on public schema
GRANT USAGE, CREATE ON SCHEMA public TO mrm_migrator;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO mrm_migrator;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO mrm_migrator;

-- 4. Grant application role ONLY least-privilege DML (SELECT, INSERT, UPDATE, DELETE)
--    No CREATE, DROP, ALTER, or TRUNCATE privileges.
GRANT USAGE ON SCHEMA public TO mrm_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO mrm_app_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO mrm_app_user;

-- 5. Ensure future tables created by `mrm_migrator` automatically grant DML to `mrm_app_user`
ALTER DEFAULT PRIVILEGES FOR ROLE mrm_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO mrm_app_user;

ALTER DEFAULT PRIVILEGES FOR ROLE mrm_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO mrm_app_user;

-- ============================================================================
-- 6. Step 2 Row-Level Security Structure (DO NOT ENABLE YET IN STEP 1)
-- ============================================================================
-- In Step 2, after authentication and tenant-scoped `withWorkspace()` wrappers
-- are verified on every service, enforce tenant isolation per workspace table:
--
--   ALTER TABLE public.<tenant_table> ENABLE ROW LEVEL SECURITY;
--   ALTER TABLE public.<tenant_table> FORCE ROW LEVEL SECURITY;
--   DROP POLICY IF EXISTS tenant_isolation_policy ON public.<tenant_table>;
--   CREATE POLICY tenant_isolation_policy ON public.<tenant_table>
--     FOR ALL
--     TO mrm_app_user
--     USING ("organizationId" = NULLIF(current_setting('app.current_workspace_id', true), ''))
--     WITH CHECK ("organizationId" = NULLIF(current_setting('app.current_workspace_id', true), ''));
--
-- Transaction-local setting (safe for Neon PgBouncer transaction pooling):
--   SELECT set_config('app.current_workspace_id', '<verified_workspace_id>', true);
-- ============================================================================
