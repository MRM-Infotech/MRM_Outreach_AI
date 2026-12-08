# MRM_Outreach_AI — Repository Audit Report

**Audit Date:** 2026-12-08  
**Branch / HEAD Audited:** `main` (`01e8cb3`)  
**Scope:** Read-only audit of the full monorepo (`apps/web`, `apps/api`, `apps/worker`, `packages/*`, `infrastructure/`, root config, and full git history). No source files were modified; only this report (`docs/repo-audit.md`) was written.

---

## 1. Folder Tree (Depth 3)

Excluding `node_modules`, `.git`, `.next`, `.venv`, `__pycache__`, `dist`, `build`:

```text
MRM_Outreach_AI/
├── .turbo/
│   └── cache/
├── apps/
│   ├── api/
│   │   ├── .agents/
│   │   ├── .claude/
│   │   ├── .turbo/
│   │   ├── prisma/
│   │   ├── scripts/
│   │   ├── src/
│   │   ├── test/
│   │   ├── .env.example
│   │   ├── .gitattributes
│   │   ├── .oxlintrc.json
│   │   ├── .prettierrc
│   │   ├── AGENTS.md
│   │   ├── CLAUDE.md
│   │   ├── nest-cli.json
│   │   ├── package.json
│   │   ├── README.md
│   │   ├── tsconfig.build.json
│   │   ├── tsconfig.json
│   │   ├── vitest.config.e2e.ts
│   │   └── vitest.config.ts
│   ├── web/
│   │   ├── .turbo/
│   │   ├── public/
│   │   ├── src/
│   │   ├── .env.local
│   │   ├── .gitignore
│   │   ├── AGENTS.md
│   │   ├── components.json
│   │   ├── eslint.config.mjs
│   │   ├── next.config.ts
│   │   ├── next-env.d.ts
│   │   ├── package.json
│   │   ├── README.md
│   │   ├── tsconfig.json
│   │   └── vercel.json
│   └── worker/
│       ├── app/
│       ├── tests/
│       ├── .env.example
│       ├── pyproject.toml
│       ├── README.md
│       └── requirements.txt
├── docs/
│   ├── architecture/
│   │   └── overview.md
│   ├── DEMO_AND_VIVA_RUNBOOK.md
│   ├── DEPLOYMENT_AND_SES_SETUP.md
│   ├── EVALUATION_RESULTS.md
│   ├── PROGRESS_LOG.md
│   └── repo-audit.md
├── infrastructure/
│   ├── docker/
│   │   ├── api.Dockerfile
│   │   ├── web.Dockerfile
│   │   └── worker.Dockerfile
│   └── redis/
│       └── README.md
├── packages/
│   ├── api-contracts/
│   │   ├── src/
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── config/
│   │   ├── src/
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── database/
│   │   ├── prisma/
│   │   ├── src/
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── shared/
│   │   ├── src/
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── validators/
│       ├── src/
│       ├── package.json
│       └── tsconfig.json
├── .env.example
├── .gitignore
├── docker-compose.yml
├── neon.ts
├── package.json
├── package-lock.json
├── README.md
├── render.yaml
└── turbo.json
```

---

## 2. Top-Level Apps & Packages Inventory

Local environment observed on Windows: **Node.js `v24.19.0`**, **npm `11.17.0`**. (`python` / `py` were not accessible on `PATH` in the audited shell.)

| Component / Path | Language & Version | Framework & Version | Package Manager | Scripts | Entry Points | How to Run Locally (PowerShell) |
|---|---|---|---|---|---|---|
| **Root Monorepo** (`package.json`) | Node.js `v24.19.0` (Docker uses `node:20-alpine`) | Turborepo `^2.11.13` (`npm` workspaces) | `npm@11.17.0` (`package-lock.json`) | `dev`, `build`, `lint`, `typecheck`, `dev:web`, `dev:api`, `dev:worker`, `db:generate`, `db:validate`, `db:migrate`, `db:push`, `db:studio` | `turbo.json`, `docker-compose.yml`, `render.yaml`, `neon.ts` | `npm install`; `docker compose up -d redis`; `npm run db:generate`; `npm run dev` |
| **Frontend (`apps/web`)** | TypeScript `^5` (`strict: true`), React `19.3.0` | Next.js `16.4.6` (App Router, Tailwind CSS `4.3.3`) | `npm` workspace (`web`) | `dev` (`next dev`), `build` (`next build --webpack`), `start` (`next start`), `lint` (`eslint`) | `apps/web/src/app/layout.tsx`, `apps/web/src/app/page.tsx` *(conflicts with `(dashboard)/page.tsx`)* | `npm --workspace=apps/web run dev` (serves `http://localhost:3000`) |
| **Backend API (`apps/api`)** | TypeScript `^5.7.0`, Node.js (`@types/node ^22`) | NestJS `^11.0.0`, Express `^5.0.0`, Prisma `^6.2.0` (installed `6.19.3`), BullMQ `^5.34.0` | `npm` workspace (`api`) | `build`, `dev`, `start`, `start:dev`, `start:debug`, `start:prod`, `format`, `lint`, `test`, `typecheck`, `eval:v11`, `seed:demo`, `verify:redis` | `apps/api/src/main.ts` (`dist/main.js`), `apps/api/src/app.module.ts` | Ensure `.env` exists and `npm run db:generate` has run, then `npm --workspace=apps/api run dev` (serves `http://localhost:3001/api`) |
| **Python Worker (`apps/worker`)** | Python `>=3.10` (`Dockerfile` uses `python:3.11-slim`) | FastAPI `>=0.115.0` (`requirements.txt`: `>=0.115.6`), Uvicorn `>=0.32.0` (`>=0.34.0`), Pydantic `>=2.10.0`, `google-generativeai`, `httpx`, `beautifulsoup4` | `pip` (`requirements.txt` & `pyproject.toml` — out of sync) | None in `pyproject.toml`; root `dev:worker` uses `&&` (bash syntax, breaks in PS 5.1) | `apps/worker/app/main.py` (`app`) | `Set-Location apps\worker; .\.venv\Scripts\Activate.ps1; uvicorn app.main:app --reload --port 8001` |
| **`packages/database`** | TypeScript `^5.7.0`, Prisma Schema | Prisma `^6.2.0` (`prismaSchemaFolder`) | `npm` workspace (`@mrm/database`) | `db:generate` *(missing `--schema=prisma`)*, `db:validate` | `packages/database/src/index.ts`, `packages/database/prisma/schema.prisma` | Run from root: `npm run db:generate`; `npm run db:validate` |
| **`packages/api-contracts`** | TypeScript `^5.7.0` | None | `npm` workspace (`@mrm/api-contracts`) | `typecheck` | `packages/api-contracts/src/index.ts` | `npm --workspace=packages/api-contracts run typecheck` |
| **`packages/config`** | TypeScript `^5.7.0` | None | `npm` workspace (`@mrm/config`) | `typecheck` | `packages/config/src/index.ts` | `npm --workspace=packages/config run typecheck` |
| **`packages/shared`** | TypeScript `^5.6.0` | None | `npm` workspace (`@mrm/shared`) | `typecheck` | `packages/shared/src/index.ts` | `npm --workspace=packages/shared run typecheck` |
| **`packages/validators`** | TypeScript `^5.7.0` | Zod `^3.24.0` | `npm` workspace (`@mrm/validators`) | `typecheck` | `packages/validators/src/index.ts` | `npm --workspace=packages/validators run typecheck` |
| **Infrastructure** | Docker, Redis `7-alpine`, Render Blueprint, Vercel | `docker-compose.yml`, `render.yaml`, `apps/web/vercel.json`, `neon.ts` | N/A | N/A | `infrastructure/docker/{api,web,worker}.Dockerfile` | `docker compose up -d` (starts local Redis on port `6379`) |

> **PowerShell Note:** Root `package.json` script `"dev:worker": "cd apps/worker && uvicorn app.main:app --reload --port 8001"` uses `&&`, which works under `cmd.exe` (via `npm run`) if `uvicorn` is on `PATH`, but fails if pasted directly into Windows PowerShell 5.1.

---

## 3. Environment Variable Audit

### 3A. Variables Used in Code AND Present in Root `.env.example`

| Variable | In Root `.env.example` | In Sub-`.env.example` | Where Read in Code | Notes |
|---|---|---|---|---|
| `DATABASE_URL` | Yes | `apps/api/.env.example` | `packages/database/prisma/schema.prisma:3`, `apps/api/src/config/env.ts:16`, `apps/api/prisma/seed-demo.ts:19` | Optional in `env.ts` (does not fail fast at boot). |
| `DIRECT_URL` | Yes | No | `packages/database/prisma/schema.prisma:4`, `apps/api/src/config/env.ts:18` | Required by Prisma (`validate`/`migrate`). |
| `JWT_SECRET` | Yes | No | `apps/api/src/modules/auth/auth.service.ts:19`, `apps/api/src/common/guards/jwt-auth.guard.ts:78`, `apps/api/src/config/env.ts:30` | Runtime fails closed if missing or `< 32` chars; optional in `env.ts`. |
| `ENCRYPTION_KEY` | Yes | No | `apps/api/src/common/utils/crypto.util.ts:14`, `apps/api/src/config/env.ts:35` | Runtime fails closed if invalid/missing; optional in `env.ts`. |
| `REDIS_URL` | Yes | No | `apps/api/src/common/queues/queue.service.ts:22`, `apps/api/src/common/queues/v11.queues.ts:20,34`, `apps/api/src/config/env.ts:19`, `apps/api/scripts/verify-redis-bullmq.ts:8,22`, `apps/worker/app/core/config.py:11` | Supports `redis://` and `rediss://`; defaults to `redis://localhost:6379`. |
| `GEMINI_API_KEY` | Yes | `apps/worker/.env.example` | `apps/api/src/adapters/llmPlanner.adapter.ts:30,109`, `apps/api/src/integrations/ai/gemini.provider.ts:11`, `apps/api/src/modules/ai-writer/prompt-agent.service.ts:215`, `apps/api/src/config/env.ts:36`, `apps/worker/app/core/config.py:12`, `apps/worker/app/ai/email_generator.py:24` | Used across API and Worker. |
| `LLM_PROVIDER` | Yes | No | `apps/api/src/adapters/llmPlanner.adapter.ts:103`, `apps/api/src/config/env.ts:38` | Defaults to `gemini`. |
| `LLM_MODEL` | Yes | No | `apps/api/src/adapters/llmPlanner.adapter.ts:31,110`, `apps/api/src/config/env.ts:42` | Defaults to `gemini-2.5-flash`. Worker `business_analyzer.py` ignores this and hardcodes `gemini-2.0-flash`. |
| `GOOGLE_PLACES_API_KEY` | Yes | No | `apps/api/src/adapters/placesSearch.adapter.ts:126`, `apps/api/src/config/env.ts:37` | Required only when executing `search_places`. |
| `AWS_ACCESS_KEY_ID` | Yes | No | `apps/api/src/integrations/email/ses.provider.ts:25`, `apps/api/src/config/env.ts:46` | Missing keys silently trigger simulated SES sends. |
| `AWS_SECRET_ACCESS_KEY` | Yes | No | `apps/api/src/integrations/email/ses.provider.ts:26`, `apps/api/src/config/env.ts:47` | Missing keys silently trigger simulated SES sends. |
| `AWS_REGION` | Yes | No | `apps/api/src/integrations/email/ses.provider.ts:24`, `apps/api/src/config/env.ts:48` | Defaults to `us-east-1`. |
| `WORKER_URL` | Yes | No | `apps/api/src/common/utils/worker-client.util.ts:2`, `apps/api/src/config/env.ts:55` | **Required** in `env.ts` (API fails boot if unset). |
| `INTERNAL_WORKER_SECRET` | Yes | `apps/worker/.env.example` | `apps/api/src/common/utils/worker-client.util.ts:10`, `apps/api/src/config/env.ts:61`, `apps/worker/app/core/config.py:14`, `apps/worker/app/core/security.py:12` | Shared header `X-Worker-Secret`. |
| `NEXT_PUBLIC_API_URL` | Yes | No | `apps/web/next.config.ts:3`, `apps/web/src/lib/api.ts:4`, plus 8 page/component files in `apps/web/src/` | Defaults to `http://localhost:3001/api`. |

### 3B. Variables Read by Code / Validated in Config but MISSING from Root `.env.example`

| Variable | Where Read in Code | Default / Behavior | Impact of Omission |
|---|---|---|---|
| `AWS_SES_FROM_EMAIL` | `apps/api/src/integrations/email/ses.provider.ts:122`, `apps/api/src/modules/campaigns/campaigns.service.ts:279`, `apps/api/src/config/env.ts:53` | Falls back to `noreply@mrmoutreach.ai` | **Bug:** `.env.example` & `render.yaml` set `SES_FROM_EMAIL`, so configured sender email is ignored! |
| `API_PUBLIC_URL` | `apps/api/src/modules/campaigns/campaigns.service.ts:314`, `apps/api/src/modules/suppressions/suppressions.service.ts:247`, `apps/api/src/config/env.ts:54` | Falls back to `http://localhost:3001/api` | **Bug:** Missing from `.env.example` and `render.yaml`; production unsubscribe & tracking URLs point to `localhost:3001`. |
| `CORS_ORIGINS` | `apps/api/src/common/security/core-security.ts:18`, `apps/api/src/common/utils/cookie.util.ts:41`, `apps/api/src/config/env.ts:62` | Defaults to `http://localhost:3000` | Production cross-origin browser requests will fail CORS/Origin checks unless explicitly configured. |
| `PORT` | `apps/api/src/main.ts:24`, `apps/api/src/config/env.ts:15` | `3001` | Undocumented in root `.env.example`. |
| `NODE_ENV` | `apps/api/src/common/utils/cookie.util.ts:7,20`, `apps/api/src/config/env.ts:14`, `apps/api/prisma/seed-demo.ts:24` | `development` | Controls `Secure` / `SameSite` auth cookie flags and demo seed guard. |
| `EXPORT_STORAGE_DIR` | `apps/api/src/workers/v11.workers.ts:42`, `apps/api/src/config/env.ts:63` | `<cwd>/storage/exports` | Local XLSX export storage path. |
| `DISABLE_BULLMQ_WORKERS` | `apps/api/src/modules/scrape-jobs/scrape-jobs.processor.ts:54`, `apps/api/src/workers/v11.workers.ts:420` | Unset (workers enabled) | Disables BullMQ workers when set to `'true'`. |
| `DISABLE_EMBEDDED_WORKERS` | `apps/api/src/workers/v11-worker.lifecycle.ts:21` | Unset (lifecycle enabled) | Duplicate toggle separate from `DISABLE_BULLMQ_WORKERS`. |
| `ALLOW_DEMO_SEED` | `apps/api/prisma/seed-demo.ts:24` | Refuses to seed unless `'true'` | Required for local `npm --workspace=apps/api run seed:demo`. |
| `DEMO_USER_PASSWORD` | `apps/api/prisma/seed-demo.ts:35` | Falls back to demo password | Overrides seeded demo password locally. |
| `DATABASE_URL_UNPOOLED` | `apps/api/src/config/env.ts:17` | Optional | Accepted in Zod schema only; not read by Prisma or services. |
| `ENVIRONMENT` | `apps/worker/app/core/config.py:10` | `development` | Worker environment label (not currently used in logic). |
| `API_BASE_URL` | `apps/worker/app/core/config.py:13` | `http://localhost:3001/api` | Present in `apps/worker/.env.example`, missing from root `.env.example`; not currently referenced by worker routes. |

### 3C. Variables in `.env.example` Files That NOTHING Uses at Runtime

| Variable | Defined In | Status | Details |
|---|---|---|---|
| `SES_FROM_EMAIL` | Root `.env.example:25`, `render.yaml:64`, `apps/api/src/config/env.ts:52` | **Unused at runtime (Mismatch)** | Code reads `AWS_SES_FROM_EMAIL` instead (`ses.provider.ts:122`, `campaigns.service.ts:279`). |
| `JWT_EXPIRATION` | Root `.env.example:7`, `render.yaml:42`, `apps/api/src/config/env.ts:31` | **Unused at runtime** | `apps/api/src/modules/auth/auth.service.ts:40` hardcodes `expiresIn: '7d'`. |
| `OPENAI_API_KEY` | `apps/worker/.env.example:1` | **Unused** | Nothing in `apps/worker` or `apps/api` reads `OPENAI_API_KEY` (despite `openai` in `requirements.txt`). |
| `GOOGLE_GEMINI_API_KEY` | `apps/worker/.env.example:2` | **Unused** | Worker only reads `GEMINI_API_KEY`. |
| `API_BASE_URL` | `apps/worker/.env.example:4` | **Parsed only, never used** | Loaded into `settings.API_BASE_URL` in `apps/worker/app/core/config.py:13` but unreferenced in worker endpoints/services. |

---

## 4. `.gitignore` Coverage & Secret Leak Scan

### 4A. `.gitignore` Audit

| File / Pattern | Root `.gitignore` | `apps/web/.gitignore` | Assessment |
|---|---|---|---|
| `.env` | Covered (`L14`) | Covered via `.env*` (`L34`) | Present |
| `apps/api/.env`, `apps/worker/.env`, `apps/web/.env.local` | Covered explicitly (`L15-17`) | Covered via `.env*` (`L34`) | Present |
| `.env.local`, `.env.*.local` | Covered (`L18-21`) | Covered (`L34`) | Present |
| `.env.*` general (e.g., `.env.production`, `.env.staging`, `apps/api/.env.local`) | **Missing** | Covered (`L34`) | **Gap:** Root `.gitignore` lists specific `.env` paths rather than `.env.*` + `!.env.example`. |
| `*.pem`, `*.key`, `*.p12`, `*.pfx`, `*service-account*.json` | **Missing** | Only `*.pem` (`L25`) | **Gap:** Key/certificate files dropped at root or `apps/api/` are not ignored. |
| `.neon` | Covered (`L65`) | N/A | Present |

### 4B. Working Tree & Git History Secret Scan

Scanned the entire working tree and full commit history (`git log --all`, `git ls-files`, `-S"SECRET"`, and credential markers `AIza`, `AKIA`, `sk-`, `ghp_`, `npg_`, `BEGIN PRIVATE KEY`, `postgresql://`, `rediss://`, `JWT_SECRET=`). **No secret values are printed.**

| Check | Result | File & Commit Evidence |
|---|---|---|
| Tracked `.env` / key / certificate files (`git ls-files`) | **Clean** | Only `.env.example`, `apps/api/.env.example`, `apps/worker/.env.example` are tracked. Local `apps/web/.env.local` is untracked and gitignored. |
| Historical committed `.env` or secret files (`git log --all`) | **Clean** | Zero `.env`, `.pem`, `.key`, or credential JSON files were ever committed across all commits (`e9b6159` through `01e8cb3`). |
| `git log --all -S"SECRET"` hits | **Clean (code/docs/placeholders only)** | Matches only env variable names (`JWT_SECRET`, `AWS_SECRET_ACCESS_KEY`, `INTERNAL_WORKER_SECRET`) in `.env.example`, `render.yaml`, `docs/DEPLOYMENT_AND_SES_SETUP.md`, `apps/api/src/...`, `apps/worker/app/...`, test files, and `.agents`/`.claude` skill docs (commits `e9b6159`, `a139355`, `7a322a6`, `fa8567b`, `3aa467f`, `3eb7b5f`, `c94ce95`). |
| Real API keys / cloud DB URLs (`AIza`, `AKIA`, `sk-`, `ghp_`, `npg_`, `neon.tech`, `upstash.io`, private keys) | **Clean** | Zero live secrets found in working tree or git history. Matches in commit `3aa467f` (`docs/repo-audit.md`) were pattern documentation strings only; `postgresql://` in commits `e9b6159` / `a139355` (`.env.example`, `apps/api/.env.example`) are localhost placeholders. |
| Hardcoded fallback secrets in runtime code | **Clean (with 1 dev-seeder note)** | `auth.service.ts`, `jwt-auth.guard.ts`, `crypto.util.ts`, `worker-client.util.ts`, and `apps/worker/app/core/security.py` all fail closed with no hardcoded fallback secret. Note: `apps/api/prisma/seed-demo.ts:35,449` contains a default local demo password fallback and logs it to stdout (guarded by `NODE_ENV !== 'production' && ALLOW_DEMO_SEED === 'true'`). |

---

## 5. Database Schema, Prisma Models & Migrations

### 5A. Prisma Setup

- **Schema Location:** `packages/database/prisma/` using multi-file `previewFeatures = ["prismaSchemaFolder"]` (`packages/database/prisma/schema.prisma:9` — Prisma 6.19.3 emits a deprecation warning because `prismaSchemaFolder` is now GA).
- **Datasource:** PostgreSQL (`url = env("DATABASE_URL")`, `directUrl = env("DIRECT_URL")`).
- **Prisma CLI / Client Version:** Declared `^6.2.0`, installed `6.19.3`.
- **Important Build Footgun:** Root `package.json` runs `--schema=packages/database/prisma` (directory), whereas `packages/database/package.json` runs `prisma generate` (which loads `prisma/schema.prisma` alone without the `models/` and `enums/` subdirectories, generating an empty client that breaks `apps/api` builds!).

### 5B. Prisma Models (31 Models) & Enums (16 Enums)

| Schema File (`packages/database/prisma/...`) | Models / Enums | RLS Enabled in Migrations? |
|---|---|---|
| `enums/ai-enums.prisma` | `AnalysisStatus`, `OpportunityPriority`, `DraftStatus`, `AgentRunStatus` | N/A |
| `enums/common-enums.prisma` | `UserRole`, `RecordStatus`, `JobStatus`, `ScrapeJobStatus`, `EmailStatus` | N/A |
| `enums/email-enums.prisma` | `CampaignStatus`, `RecipientStatus`, `CampaignLeadStatus`, `ExportStatus`, `MessageStatus`, `EmailEventType`, `SuppressionReason` | N/A |
| `enums/lead-enums.prisma` | `ActivityType`, `LeadStatus`, `EmailValidationStatus`, `EmailSource`, `LeadSourceType`, `ContactType`, `VerificationStatus` | N/A |
| `models/organization.prisma` | `Organization` | No (tenant root table) |
| `models/user.prisma` | `User` | No (global identity table) |
| `models/membership.prisma` | `Membership` | Yes (`workspace_id` OR `user_id`) |
| `models/lead.prisma` | `Lead` | Yes (`organizationId`) |
| `models/lead-contact.prisma` | `LeadContact` | Yes (`organizationId`) |
| `models/lead-note.prisma` | `LeadNote` | Yes (`organizationId`) |
| `models/lead-tag.prisma` | `LeadTag`, `LeadTagAssignment` | `LeadTag`: Yes; **`LeadTagAssignment`: Missing** (no `organizationId`) |
| `models/lead-activity.prisma` | `LeadActivity` | **Missing** (no `organizationId`) |
| `models/lead-source.prisma` | `LeadSource` | **Missing** (no `organizationId`) |
| `models/saved-view.prisma` | `SavedView` | Yes (`organizationId`) |
| `models/scrape-job.prisma` | `ScrapeJob` | Yes (`organizationId`) |
| `models/website-audit.prisma` | `WebsiteAudit` | Yes (`organizationId`) |
| `models/ai-analysis.prisma` | `AiAnalysis` | Yes (`organizationId`) |
| `models/service-offering.prisma` | `ServiceOffering` | Yes (`organizationId`) |
| `models/email-template.prisma` | `EmailTemplate` | Yes (`organizationId`) |
| `models/email-draft.prisma` | `EmailDraft` *(unused by API)* | Yes (`organizationId`) |
| `models/email-log.prisma` | `EmailLog` | Yes (`organizationId` OR `email_tracking_id`) |
| `models/email-message.prisma` | `EmailMessage` | Yes (`organizationId` OR `ses_message_id`) |
| `models/email-event.prisma` | `EmailEvent`, `WebhookEvent` | `EmailEvent`: Yes; `WebhookEvent`: No (global dedup table) |
| `models/campaign.prisma` | `Campaign` | Yes (`organizationId`) |
| `models/campaign-recipient.prisma` | `CampaignRecipient` | Yes (`organizationId`) |
| `models/sending-account.prisma` | `SendingAccount` | Yes (`organizationId`) |
| `models/smtp-account.prisma` | `SmtpAccount` | Yes (`organizationId`) |
| `models/suppression.prisma` | `Suppression`, `UnsubscribeToken` | Yes (`organizationId`; `UnsubscribeToken` also allows `unsubscribe_token_hash`) |
| `models/automation-job.prisma` | `AutomationJob` | Yes (`organizationId`) |
| `models/usage-record.prisma` | `UsageRecord` | Yes (`organizationId`) |
| `models/audit-log.prisma` | `AuditLog` | Yes (`organizationId`) |
| `models/v11-models.prisma` | `Template`, `ExportJob`, `Draft`, `AgentRun` | Yes (`organizationId` with `NULLIF`) |

### 5C. Migrations & Schema Risks

| Migration Folder | Purpose | Critical Issues |
|---|---|---|
| *(Missing baseline migration)* | Base table creation (`organizations`, `users`, `leads`, `campaigns`, etc.) | **CRITICAL:** Neither migration creates the base tables; `prisma migrate deploy` (used as `preDeployCommand` in `render.yaml:23`) **will fail on a fresh Neon database** unless `prisma db push` ran first. |
| `20261203000000_rls_and_hardening/migration.sql` | Adds enum values, `scrape_jobs` idempotency columns, `webhook_events` table, and `ENABLE`/`FORCE ROW LEVEL SECURITY` on 24 tables. | Does not use `NULLIF(current_setting(...), '')` (unlike v1.1 migration); does not create the `mrm_app_user` non-`BYPASSRLS` role referenced in `render.yaml:37`. |
| `20261203160000_v11_schema_and_rls/migration.sql` | Adds v1.1 enums, columns on `leads` & `website_audits`, creates `templates`, `export_jobs`, `drafts`, `agent_runs`, and enables/forces RLS. | Same: no least-privilege role creation; `lead_activities`, `lead_sources`, `lead_tag_assignments` remain without RLS. |

---

## 6. Tests, CI, Linting & Formatting Setup

| Category | Scope | Existing Setup / Files | Status & Gaps |
|---|---|---|---|
| **Unit / Security Tests (API)** | `apps/api` | `apps/api/vitest.config.ts` (`include: ['**/*.spec.ts']`), `apps/api/src/app.controller.spec.ts` (starter), `apps/api/test/security.spec.ts` (381 lines, mocked Prisma/SES/SNS), `apps/api/test/security-primitives.test.ts` (`node:test`) | **Partial:** `security-primitives.test.ts` is **skipped by `npm test`** because of `.test.ts` suffix. No real-DB RLS tests, no RBAC tests, and `security.spec.ts:275` mocks out `verifySnsSignature`. |
| **E2E Tests (API)** | `apps/api` | `apps/api/vitest.config.e2e.ts`, `apps/api/test/app.e2e-spec.ts` (tests `GET /` only) | **Minimal:** Starter test only; no `test:e2e` script in `apps/api/package.json`. |
| **Eval Harness (API)** | `apps/api` | `apps/api/scripts/eval/{run-all-evals,eval-xlsx-and-templates,eval-email-analysis,eval-prompt-agent,eval-mock-ses-throughput}.ts` (`npm --workspace=apps/api run eval:v11`) | **Partial:** Synthetic/mocked only (`eval-prompt-agent` uses hardcoded simulated output; `eval-mock-ses-throughput` uses an in-memory `Set`). |
| **Worker Tests** | `apps/worker` | `apps/worker/tests/test_worker_security.py` (pytest, 75 lines: `X-Worker-Secret` on `/internal/scrape` + SSRF IP checks) | **Partial:** Does not test `/jobs/audit`, `/jobs/analyze`, `/ai/generate-email`, redirect-based SSRF, or Gemini parsing. |
| **Frontend Tests** | `apps/web` | **None** | **Missing:** Zero unit, component, or Playwright/Cypress E2E tests. |
| **CI / CD** | Root | **No `.github/workflows/` directory**; deployment configs exist (`render.yaml`, `apps/web/vercel.json`, `infrastructure/docker/*.Dockerfile`) | **Missing:** No automated CI pipeline running typecheck, lint, tests, or builds on push/PR. `web.Dockerfile:7` runs broken `npm run build --filter=web`. |
| **Linting** | Monorepo | `apps/web/eslint.config.mjs` (ESLint 9 + `eslint-config-next`); `apps/api/.oxlintrc.json` + `apps/api/package.json` `"lint": "eslint ..."` | **Broken in API & Worker:** Neither `eslint` nor `oxlint` is installed in `apps/api/package.json` or root `package.json` (so `npm run lint` fails in `api`). No Python linter (`ruff`/`flake8`) configured. |
| **Formatting** | Monorepo | `apps/api/.prettierrc` (`singleQuote`, `trailingComma: all`) + `"format": "prettier ..."` | **Broken / Missing:** `prettier` is not installed anywhere in `package.json`; no formatting config in root, `apps/web`, or `apps/worker` (`black`/`ruff format`). |

---

## 7. Security Quick Scan

### 7A. Frontend (`apps/web`)

| Checklist Category | Status | Evidence (Files & Lines) | Key Findings & Gaps |
|---|---|---|---|
| **UI and mobile** | **Partial** | `apps/web/src/components/layout/AppShell.tsx:50-192`, `apps/web/src/app/globals.css:1-35`, `apps/web/src/components/ui/GlassCard.tsx:15-68`, `apps/web/src/app/page.tsx`, `apps/web/src/app/(dashboard)/page.tsx` | Mobile drawer exists in `AppShell`, **but theme migration broke contrast across most pages**: `globals.css` dropped `.glass-card`, `.btn-lime`, and shadcn variables (`--card`, `--primary`, `--background`, etc.), causing white-on-white unreadable text on `/dashboard`, `/leads`, `/campaigns`, `/settings`, `/agent`, `/templates`, and unstyled buttons on `/login`/`/register`. Root `/` has a parallel-page conflict (`app/page.tsx` vs `(dashboard)/page.tsx`); 8 dashboard subroutes are empty 8-line stubs; 9+ routes are missing from the sidebar. |
| **Forms** | **Partial** | `apps/web/src/app/(auth)/login/page.tsx:29-60`, `register/page.tsx:24-61`, `forgot-password/page.tsx:17-36`, `apps/web/src/components/services/service-offerings-manager.tsx:73-111`, `apps/web/src/app/(dashboard)/pipeline/page.tsx:92` | `react-hook-form` and `zod` are installed in `package.json` but imported by **0 files**. `/forgot-password` is a fake `setTimeout` stub. `service-offerings-manager.tsx` lacks double-submit guards and silently swallows errors. `<Toaster />` is only mounted on `/pipeline`, so `sonner` error/success toasts fail silently on all other routes. |
| **Security and storage** | **Partial** | `apps/web/src/lib/auth-api.ts:66-105`, `apps/web/next.config.ts:11-42`, `apps/web/vercel.json:5-23`, `apps/web/src/app/(dashboard)/layout.tsx:26-65`, `apps/web/src/components/analysis/analysis-hub-view.tsx:232`, `apps/web/src/components/templates/TemplateMapperStudio.tsx:358` | **Good:** Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `document.cookie`, or JWTs in `localStorage`; `credentials: 'include'` / `withCredentials: true` used consistently. **Gaps:** No `middleware.ts` route protection and `DashboardLayout` never redirects unauthenticated users or renders `sessionExpired`; CSP allows `'unsafe-inline' 'unsafe-eval'` in `script-src`; missing HSTS header in `next.config.ts`/`vercel.json`; naive `startsWith('http')` external link checks in `analysis-hub-view.tsx` and `email-studio-workspace.tsx`; unvalidated `downloadUrl` href in `TemplateMapperStudio.tsx`. |
| **Accessibility and privacy UX** | **Partial** | `apps/web/src/app/globals.css:30-35`, `apps/web/src/components/ui/dialog.tsx:10-24`, `apps/web/src/components/layout/command-menu.tsx:188-354`, `apps/web/src/components/layout/cookie-consent-banner.tsx`, `apps/web/src/app/{privacy,terms,unsubscribe}/page.tsx` | **Good:** `prefers-reduced-motion`, landmark tags, and human-approval UI gates on `/agent`. **Gaps:** Custom dialogs/drawers lack `role="dialog"`, `aria-modal`, focus traps, and `Escape` handlers; `CookieConsentBanner` is never mounted (breaking footer `"Cookie Settings"`); `/privacy` & `/terms` link to non-existent `/settings#data-deletion` and omit email open-tracking pixel disclosure; `AppShell` topbar `⌘K` input is unwired. |
| **Performance and release hygiene** | **Partial** | `apps/web/package.json:7,13,29`, `apps/web/next.config.ts:24-25`, `apps/web/src/lib/providers.tsx`, `apps/web/src/app/error.tsx:21`, `apps/web/src/components/leads/leads-manager.tsx` | `@tanstack/react-query` (`providers.tsx`) is never mounted (0 `useQuery` calls). `next build --webpack` is paired with `@tailwindcss/turbopack` and no `postcss.config`. Major dead code (`leads-manager.tsx` 1,179 lines, `templates-manager.tsx` 522 lines, `campaigns-api.ts`, 8 stub pages). 10 hardcoded `http://localhost:3001/api` fallbacks; `error.tsx:21` exposes raw `error.message`; 23 `: any` usages despite `strict: true`. |

### 7B. Backend (`apps/api`) & Worker (`apps/worker`)

| Checklist Category | Status | Evidence (Files & Lines) | Key Findings & Gaps |
|---|---|---|---|
| **Authentication and sessions** | **Partial** | `apps/api/src/modules/auth/{auth.service.ts:18-180,auth.controller.ts:28-62,dto/auth.dto.ts:11-13}`, `apps/api/src/common/guards/jwt-auth.guard.ts:31-141`, `apps/api/src/common/utils/{cookie.util.ts:6-28,password.util.ts:3-16}`, `apps/api/src/common/security/core-security.ts:43-61` | **Good:** HS256 JWT + issuer/audience check + live DB membership check; `scryptSync` + `timingSafeEqual`; HttpOnly/Secure/SameSite cookie; fail-closed `JWT_SECRET` (`>=32` chars); `/api/auth` rate limit (20/15m). **Gaps:** No refresh tokens or revocation (hardcoded 7-day JWT ignores `JWT_EXPIRATION`); `accessToken` also returned in JSON body; no password reset/email verification/MFA; `@MinLength(6)` with no `@MaxLength` (`scryptSync` DoS); uncaught `URIError` in `jwt-auth.guard.ts:40` on malformed cookie (`%`); in-memory rate limiter. |
| **Authorization and BOLA/IDOR** | **Partial** | `apps/api/src/app.module.ts:91-98`, `apps/api/src/modules/usage/usage.service.ts:111-116,188-196`, `apps/api/src/modules/suppressions/suppressions.controller.ts:70-106`, `apps/api/src/modules/campaigns/campaigns.service.ts:65-67`, `apps/api/src/modules/smtp-accounts/smtp-accounts.service.ts:106-119` | **Good:** Global `JwtAuthGuard` + `RolesGuard` + `@Roles(...)` on mutations. **CRITICAL Gaps:** (1) `UsageService.getAnalytics` omits `organizationId` on `emailEvent`, `websiteAudit`, `aiAnalysis` -> **cross-tenant data leak**; (2) Legacy `@Public() GET /api/suppressions/unsubscribe?email=&orgId=` allows **unauthenticated cross-tenant suppression & campaign cancellation**; (3) `GET /api/campaigns/:id` & `DELETE /api/smtp-accounts/:id` leak `passwordEncrypted`/`credentialsEncrypted`; (4) 5 services fall back to `organization.findFirst()`; (5) `VIEWER` can read SMTP accounts & trigger exports. |
| **Injection and validation** | **Partial** | `apps/api/src/main.ts:18`, `apps/api/src/modules/leads/services/xlsx-export.service.ts:34-41`, `apps/api/src/modules/leads/dto/import-lead.dto.ts:1-40`, `apps/api/src/modules/email-drafts/email-drafts.service.ts:213-224`, `apps/worker/app/core/security.py:21-78`, `apps/api/src/adapters/llmPlanner.adapter.ts:59-71` | **Good:** Zero `$queryRawUnsafe`; global `ValidationPipe` (`whitelist: true`) + Zod pipes; XLSX formula neutralization; worker SSRF IP/DNS checks + redirect cap; strict 6-tool agent allowlist. **Gaps:** Missing `forbidNonWhitelisted`; unvalidated nested `ImportLeadRowDataDto`; CSV formula neutralization misses leading whitespace (`leads.service.ts:708`); **SMTP host SSRF** + `tls: { rejectUnauthorized: false }` (`email-drafts.service.ts:222`); worker DNS-rebinding TOCTOU & no port restriction; unsanitized scraped content interpolated into worker Gemini prompts. |
| **Database and tenant security** | **Partial** | `apps/api/src/prisma/tenant-prisma.ts:12-71`, `packages/database/prisma/migrations/20261203*_migration.sql`, `apps/api/src/modules/{ai-analysis,contacts,dashboard,email-drafts,email-templates,leads,saved-views,service-offerings,usage,website-audit}/*.service.ts` | **Good:** Transaction-local `set_config(..., true)` PgBouncer-compatible RLS helper and `FORCE ROW LEVEL SECURITY` on 28 tables. **CRITICAL Gaps:** **97 direct `this.prisma.*` calls across 10 services bypass `withWorkspace`** (breaks under non-`BYPASSRLS` role; silently unprotected under owner role); no baseline migration; no `mrm_app_user` role created in SQL; 3 join/child tables lack RLS (`lead_activities`, `lead_sources`, `lead_tag_assignments`). |
| **Uploads and webhooks** | **Partial** | `apps/api/src/modules/leads/leads.controller.ts:149-160`, `apps/api/src/modules/webhooks/webhooks.service.ts:15-202`, `apps/api/src/common/utils/worker-client.util.ts:9-17`, `apps/worker/app/core/security.py:11-18` | **Good:** 5 MB CSV Multer cap; SNS Zod validation, `SigningCertURL` host check, RSA verification, `WebhookEvent` dedup; `hmac.compare_digest` on `X-Worker-Secret`. **CRITICAL Gap:** **SNS webhook never validates `TopicArn` allowlist** (any AWS account can auto-confirm a subscription and inject signed fake Bounce/Complaint events). Also: SNS cert fetch lacks `maxRedirects: 0`, X.509 expiry check, and bounded cache; CSV upload checks file extension only (no MIME/magic-byte/row-count cap); `200kb` JSON body limit truncates larger CSV commits. |
| **CORS and production configuration** | **Partial** | `apps/api/src/common/security/core-security.ts:6-62`, `apps/api/src/common/utils/cookie.util.ts:34-51`, `apps/api/src/config/env.ts:13-64`, `render.yaml`, `infrastructure/docker/*.Dockerfile` | **Good:** Explicit CORS allowlist with `credentials: true`; `helmet` + HSTS + `trust proxy`; Swagger disabled in prod; Redis offline resilience on startup; graceful shutdown hooks. **Gaps:** All 3 Dockerfiles run as `root` (`web.Dockerfile:7` build command is broken); `env.ts` leaves `DATABASE_URL`, `JWT_SECRET`, `ENCRYPTION_KEY`, `CORS_ORIGINS`, `API_PUBLIC_URL` optional even in production; `assertAllowedOrigin` permits missing `Origin`; `render.yaml` sets unused `SES_FROM_EMAIL` and omits `API_PUBLIC_URL`; `SesProvider` silently simulates sends if AWS keys are absent; ephemeral disk export storage. |
| **Logging, privacy and email compliance** | **Partial** | `apps/api/src/common/filters/http-exception.filter.ts:27-47`, `apps/api/src/modules/audit-logs/audit-logs.service.ts:5-45`, `apps/api/src/modules/campaigns/campaigns.service.ts:264-533`, `apps/api/src/modules/leads/services/deliverability-guard.service.ts:88-114`, `apps/api/src/workers/v11.workers.ts:282` | **Good:** 5xx stack traces suppressed; `AuditLogsService` strips sensitive keys; RFC 8058 `List-Unsubscribe` + `List-Unsubscribe-Post` + SHA-256 tokens; no raw HTML stored in DB. **Gaps:** `http-exception.filter.ts:40,45` logs/returns full `request.url` (leaking `?token=` / `?email=` query params); raw export download token saved in `agent_runs.executionSummary`; `sendCampaign` skips `PAUSED` check & `DeliverabilityGuardService` (`INVALID`/`RISKY` emails not blocked); `sendTestEmail` skips suppression check; zero data-retention/purge cron jobs or GDPR erasure endpoints. |
| **Security testing** | **Partial** | `apps/api/test/security.spec.ts`, `apps/api/test/security-primitives.test.ts`, `apps/worker/tests/test_worker_security.py`, `apps/api/vitest.config.ts:7`, `apps/api/scripts/eval/*` | **Good:** Unit coverage of AES-GCM tampering, scrypt, HTML escaping, mocked tenant isolation, CORS/headers/rate-limit, and worker SSRF/auth. **Gaps:** `security-primitives.test.ts` excluded from `npm test`; zero real-PostgreSQL RLS tests; zero RBAC tests; `security.spec.ts:275` mocks out `verifySnsSignature`; zero tests for `TopicArn`, `assertAllowedOrigin`, legacy unsubscribe abuse, SMTP SSRF, export token security, or worker `/jobs/audit` redirect SSRF. |

---

## 8. Feature Gap Comparison vs. Planned Parts

| # | Planned Part | Backend & Worker Status | Frontend (`apps/web`) Status | Overall Fit & Specific Gaps |
|---|---|---|---|---|
| **1** | **Auth & Roles** | **Partial:** `POST /api/auth/{register,login,logout}`, `GET /api/auth/me`, global `JwtAuthGuard` & `RolesGuard`. `OrganizationsController` & `UsersController` are empty stubs. | **Partial:** `/login` & `/register` exist; `/forgot-password` is a fake `setTimeout` stub; `/settings/{organization,profile}` are 8-line stubs. | **No logout button** in `AppShell`, no `middleware.ts`, `sessionExpired` unused, zero role-aware UI or team invite/role management, no password reset/refresh tokens. |
| **2** | **Lead Import & Templates** | **Partial:** CSV preview/commit (`POST /api/leads/import/{preview,commit}`), JSON export templates (`GET/POST /api/templates`), email templates CRUD. `ImportsModule` is empty. | **Partial:** `/imports` & `/leads/import` duplicate `ScrapeJobsPanel` + `ImportCsvDialog` (hidden from sidebar); `/templates` has `TemplateMapperStudio` (broken theme); `TemplatesManager` (email) is dead code. | **No `.xlsx` lead row import** on backend or frontend; no template edit/delete; `ImportLeadRowDataDto` unvalidated; `commitCsvImport` bypasses RLS and hits `200kb` body cap. |
| **3** | **Area Search** | **Partial:** `placesSearch.adapter.ts` calls Google Places Text Search v1 with compass sub-areas, only inside `v11.workers.ts` (`search_places`). `ScraperModule` is empty. | **Missing:** No dedicated Area/Places Search page or form; only reachable via free-text prompts in `/agent`. | No standalone Places search REST endpoint or UI builder, no `nextPageToken` pagination, no coordinate grid tiling. |
| **4** | **Website Classification** | **Missing:** Only binary `website == null` filter (`noWebsiteOnly`) and basic HTML flags in `auditor.py`. | **Partial / Buggy:** `"No Website"` badge/tab in `LeadsWorkspace` & `(dashboard)/page.tsx`. | **Bug:** `(dashboard)/page.tsx:109` checks `!l.websiteUrl` instead of `!l.website`, misclassifying 100% of leads as No-Website. No multi-state classifier (`SOCIAL_ONLY`, `BROKEN`, `OUTDATED`, `MODERN`). |
| **5** | **Enrichment** | **Stubbed / Partial:** `POST /api/scrape-jobs` scrapes single URL + triggers AI analysis. Agent `enrich_leads` (`v11.workers.ts:209-218`) is a count-only stub. | **Minimal:** Only an `enqueueEnrichment` checkbox in `ScrapeJobsPanel` and read-only `fieldSources` in `LeadsWorkspace` drawer. | No contact/about subpage crawler to find missing emails/phones/socials; no manual/bulk Enrich trigger in `/leads`; Playwright installed in Docker but unused. |
| **6** | **Email Validation** | **Partial:** 4-state `EmailAnalyzerService` (syntax + DNS MX/A + disposable/role/typo) exposed at `POST /api/leads/validate-emails` & agent `validate_emails`. | **Partial:** `EmailStatusBadge` + client-side 4-state filter tabs in `LeadsWorkspace`. | **Zero frontend calls to `POST /api/leads/validate-emails`**; no one-click typo-suggestion accept; `DeliverabilityGuardService` is **never called by `CampaignsService.sendCampaign`**. |
| **7** | **Excel Export** | **Wired:** `POST /api/exports`, `GET /api/exports`, signed token `GET /api/exports/:id/download`, formula-safe 3-sheet `XlsxExportService`, BullMQ `mrm-v11-exports`. | **Partial / Broken Flow:** `TemplateMapperStudio` triggers `POST /api/exports` and immediately renders Download link without polling -> **404 race condition** while job is `QUEUED`. | Ephemeral local disk storage on Render; no export history UI (`GET /api/exports` never called by frontend); no `GET /api/exports/:id`; no file TTL cleanup. |
| **8** | **AI Audit** | **Partial:** Sync `POST /api/website-audit/lead/:id` -> `auditor.py`, `POST /api/ai-analysis/lead/:id` -> `business_analyzer.py` (hardcoded `gemini-2.0-flash`). | **Partial / Buggy:** `/analysis` (`AnalysisHubView`), `AiIntelligencePanel`, and `LeadsWorkspace` drawer; `/analysis/[id]` is a stub. | `WebsiteAuditService` & `AiAnalysisService` bypass RLS; v1.1 `WebsiteAudit` columns never populated; `/leads` drawer audit section always empty (relation not fetched); `/analysis` `"View Report"` button re-triggers billable `forceFresh=true` audit! |
| **9** | **Draft Emails** | **Split / Broken:** 3 disconnected models (`EmailDraft` unused, v1.1 `Draft` written with static text by agent with no controller, `EmailLog` used by `/api/email-drafts`). | **Broken in `/campaigns`, Partial in `/email-studio`:** `CampaignsWorkspace` calls 404 `GET/POST /api/drafts`; `/email-studio` (hidden from sidebar) hits `/api/email-drafts`. | Agent-generated drafts cannot be viewed or approved in any UI; `email-drafts.service.ts:158` `regenerateWithAi` sends `snake_case` to `camelCase` worker schema -> 422 error. |
| **10** | **Campaigns & SES Sending** | **Partial:** `CampaignsController` (`GET/POST`, `generate-drafts`, `POST :id/send`) + `SesProvider` + `SmtpAccountsController`. `SendingAccountsModule`, `CampaignRecipientsModule`, `EmailDeliveryModule` are empty stubs. | **Broken:** `CampaignsWorkspace` calls 404 `POST /api/campaigns/:id/{start,pause}`, checks nonexistent `ACTIVE` status & `sentCount`/`hardBounceCount` fields; `/campaigns/new`, `/campaigns/[id]`, `/sending-accounts` are 8-line stubs. | No campaign creation or SMTP/SES setup UI; synchronous HTTP send loop (no BullMQ throttling); `EmailMessage` never created (missing `sendingAccountId`); `AWS_SES_FROM_EMAIL` vs `SES_FROM_EMAIL` mismatch; silent mock sends in prod. |
| **11** | **SNS Webhooks** | **Partial:** `POST /api/webhooks/ses` verifies RSA sig, deduplicates `WebhookEvent`, upserts `Suppression`, runs auto-pause check. `EmailEventsModule` is empty. | **Missing:** No webhook status/config or delivery event log UI. `/settings` suppression list fails to parse `{ entries }` response. | **Missing `TopicArn` allowlist**; message correlation broken because `EmailMessage` isn't created on send; `EmailLog` not updated on bounce/complaint; soft vs hard bounce not distinguished. |
| **12** | **Unsubscribe** | **Wired (with critical legacy flaw):** RFC 8058 `GET/POST /api/public/unsubscribe?token=...` + `List-Unsubscribe` headers + `SuppressionsController`. | **Partial:** `/unsubscribe` calls `POST /api/public/unsubscribe` on load; `/suppressions` (`SuppressionsManager`, hidden from sidebar) works; `/settings` suppression UI is broken. | **CRITICAL:** Unauthenticated legacy `GET /api/suppressions/unsubscribe?email=&orgId=` allows cross-tenant tampering; outbound links point to API HTML page (and default to `localhost:3001` without `API_PUBLIC_URL`); `/unsubscribe` auto-submits on prefetch. |
| **13** | **Dashboards** | **Partial (Insecure):** `GET /api/dashboard/overview`, `GET /api/dashboard/search`, `GET /api/usage/analytics`, `GET /api/audit-logs`. | **Conflicting / Buggy:** `app/page.tsx` conflicts with `(dashboard)/page.tsx` (hardcoded mock 14-day SVG chart, 20-lead cap, broken `websiteUrl` check); `/dashboard` has broken dark-on-light contrast; `/analytics` & `/pipeline` omitted from sidebar. | **CRITICAL cross-tenant leak** in `GET /api/usage/analytics`; `DashboardService` & `UsageService` bypass RLS; `GET /api/dashboard/overview` is never called by any UI page. |
| **14** | **Prompt Agent** | **Partial:** `GET/POST /api/agent/*`, `GeminiPlannerAdapter` + rule fallback, human approval gate, BullMQ `mrm-v11-agent-runs`. | **Partial (Unreadable Theme):** `/agent` (`PromptAgentWorkspace`) wired to all 5 endpoints cleanly, but renders dark text/undefined `.glass-card`/`.btn-lime` on light `#F8F7FC`. | 3 of 6 tools stubbed (`read_excel`, `enrich_leads`, `draft_emails`); rule fallback sets `location: null`; no clarification reply flow; raw export token stored in `executionSummary`. |
| **15** | **Public Website** | **Missing:** Only operational `@Public()` health/auth/webhook/unsubscribe routes. | **Minimal / Missing:** Only dark-themed `/privacy`, `/terms`, `/unsubscribe`; no landing page, pricing, contact, or public `/services` (current `/services` is an authenticated dashboard route). | Root `/` redirects straight into dashboard instead of serving a public landing page; legal pages link to missing `/settings#data-deletion` and broken Cookie Settings button. |

---

## 9. Summary: Urgent Problems, Safe-to-Keep Assets & Questions

### (a) Five Most Urgent Problems

1. **Cross-Tenant Data Leaks & Broken RLS Enforcement (`apps/api` + `packages/database`)**
   - `UsageService.getAnalytics` (`apps/api/src/modules/usage/usage.service.ts:111-116,188-196`) queries `emailEvent`, `websiteAudit`, and `aiAnalysis` with **no `organizationId` filter**, leaking cross-tenant metrics to any logged-in user.
   - Legacy `@Public() GET /api/suppressions/unsubscribe?email=&orgId=` (`apps/api/src/modules/suppressions/suppressions.controller.ts:70-106`) allows unauthenticated cross-tenant suppression and campaign cancellation.
   - **97 direct `this.prisma.*` calls across 10 services** bypass `withWorkspace()`, `CampaignsService.findOne` & `SmtpAccountsService.remove` return `passwordEncrypted`/`credentialsEncrypted`, and **there is no baseline Prisma migration** (so `prisma migrate deploy` fails on a fresh Neon database).
2. **Broken Frontend Theme Contrast, Conflicting Root Routes & 404 API Mismatches (`apps/web`)**
   - Replacing `globals.css` with Light Indigo removed `.glass-card`, `.btn-lime`, and shadcn CSS tokens while leaving nearly every page except `AppShell.tsx` and `(dashboard)/page.tsx` with white text / dark classes—rendering `/dashboard`, `/leads`, `/campaigns`, `/settings`, `/agent`, `/templates`, `/login`, and `/register` visually broken or unreadable.
   - `app/page.tsx` collides with `(dashboard)/page.tsx` on `/`, there is no `middleware.ts` or logout button, `<Toaster />` is only mounted on `/pipeline`, and active screens call nonexistent endpoints (`GET/POST /api/drafts`, `POST /api/campaigns/:id/start|pause`) or wrong fields (`lead.websiteUrl`, `data.suppressions`).
3. **SNS Webhook Spoofing & Disconnected Email Compliance/Sending Pipeline (`apps/api`)**
   - `WebhooksService` (`apps/api/src/modules/webhooks/webhooks.service.ts:47-165`) does not validate `TopicArn` against an allowlist, allowing any AWS account to auto-confirm a subscription and inject signed fake Bounce/Complaint events.
   - `CampaignsService.sendCampaign` skips `DeliverabilityGuardService` (`INVALID`/`RISKY` emails are not blocked), skips `PAUSED` and draft-approval checks, never creates `EmailMessage` (breaking SNS webhook correlation), sends synchronously in an HTTP request, and reads `AWS_SES_FROM_EMAIL` while `.env.example` / `render.yaml` define `SES_FROM_EMAIL` (plus `API_PUBLIC_URL` is missing from `render.yaml`).
4. **Disconnected Data Models & Stubbed Core Workflows Across Drafts, Agent & Exports**
   - Three incompatible draft tables (`EmailDraft`, v1.1 `Draft`, `EmailLog`) leave Prompt Agent drafts invisible everywhere in the UI; `email-drafts.service.ts:158` sends `snake_case` to the worker's `camelCase` endpoint (422 error).
   - 3 of 6 Prompt Agent tools (`read_excel`, `enrich_leads`, `draft_emails`) are stubs; `TemplateMapperStudio` never polls async XLSX exports before showing the download link (causing 404s); and `.xlsx` files are stored on ephemeral local disk.
5. **Broken Monorepo Tooling, Missing CI, Root Dockerfiles & Excluded Security Tests**
   - Zero CI/CD workflows (`.github/workflows` missing); `apps/api` `lint`/`format` scripts reference uninstalled `eslint`/`prettier`; `apps/api/vitest.config.ts` excludes `security-primitives.test.ts`; `packages/database`'s `db:generate` misses `--schema=prisma`; `apps/worker`'s `pyproject.toml` and `requirements.txt` drift; all 3 Dockerfiles run as `root`, and `web.Dockerfile:7` has a broken build command.

### (b) What Is Safe to Keep

| Area | Solid Assets Worth Preserving |
|---|---|
| **Auth & Crypto Primitives** | `apps/api/src/common/utils/crypto.util.ts` (AES-256-GCM with auth tag), `password.util.ts` (`scryptSync` + `timingSafeEqual`), `cookie.util.ts` (HttpOnly/SameSite cookie options), `JwtAuthGuard` live DB membership verification, `AuditLogsService` sensitive-key redaction. |
| **RLS Architecture Foundation** | `apps/api/src/prisma/tenant-prisma.ts` (`withWorkspace`, `withUser`, narrow token/message-id helpers using PgBouncer-safe `set_config(..., true)`) and the `FORCE ROW LEVEL SECURITY` pattern in the two SQL migrations (once a baseline migration + role setup + full service adoption are added). |
| **v1.1 Domain Engines** | `XlsxExportService` (formula-injection-safe 3-sheet ExcelJS builder), `EmailAnalyzerService` (4-state syntax/MX/disposable/role/typo engine), `DeliverabilityGuardService` (50-sample bounce/complaint threshold logic), `PromptAgentService` + `GeminiPlannerAdapter` (strict 6-tool Zod allowlist + direct-send block + human approval state machine), `placesSearch.adapter.ts` (area-splitting Google Places adapter). |
| **Worker SSRF & Internal Auth Core** | `apps/worker/app/core/security.py` (`hmac.compare_digest` + `assert_safe_public_url`) and `apps/worker/app/services/website/auditor.py` (manual redirect loop with per-hop revalidation, 2 MB cap, 10s timeout, cleaned summaries with no raw HTML persisted). |
| **RFC 8058 Unsubscribe & Core Security Middleware** | `PublicUnsubscribeController` + SHA-256 hashed `UnsubscribeToken` + `List-Unsubscribe` raw SES MIME headers in `SesProvider`; `applyCoreSecurity` (`helmet`, HSTS, CORS allowlist, `express-rate-limit`), and the Light Indigo `AppShell` + `globals.css` tokens (as the single target UI design system). |

### (c) Questions for You

1. **Single Target UI Theme & Route Map:** Should we standardize the entire `apps/web` frontend on the **Light Indigo** design system (`#F8F7FC` / `#3525CD`) and consolidate `/` vs `/dashboard`, `/leads` (`LeadsWorkspace` vs the richer 1,179-line `LeadsManager`), and the 8 empty stub routes—or do you want a **public marketing landing page** at `/` with the authenticated app under `/dashboard`?
2. **Unified Email Sending & Draft Model:** Do you want to standardize on **Amazon SES only** (deprecating custom user SMTP accounts and eliminating SMTP SSRF risk) or keep both SMTP and SES? And should we unify all drafts onto a single model (either `EmailLog` or v1.1 `Draft`) so Prompt Agent drafts, `/email-studio`, and `/campaigns` share one pipeline?
3. **Database Migration Strategy (Neon):** Is your Neon PostgreSQL database already populated via `prisma db push`, or do you want a clean initial baseline migration generated so `prisma migrate deploy` works from scratch on any new branch/environment (including creating the least-privilege `mrm_app_user` role)?
4. **Export File Storage in Production:** For asynchronous XLSX exports on Render (which has ephemeral container disks), do you prefer storing generated workbooks in **Cloudflare R2 / AWS S3** (presigned URLs), Neon/Postgres, or keeping local disk for demo/viva only?
5. **Python Worker Local Setup & Scope:** Which Python version/virtual environment do you have installed on Windows (since `python`/`py` weren't on `PATH` during this audit), and do you actually need **Playwright/Chromium** in `apps/worker` (currently installed in `worker.Dockerfile` but unused), or should we drop Playwright to keep the worker lightweight with `httpx` + `BeautifulSoup`?
