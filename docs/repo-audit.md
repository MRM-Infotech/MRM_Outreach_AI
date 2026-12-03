# MRM_Outreach_AI — Repository Audit Report

**Audit Date:** 2026-12-03  
**Scope:** Static code and configuration audit across `apps/web`, `apps/api`, `apps/worker`, `packages/*`, `infrastructure/`, and git history (`19` commits on `main`).  
**Note:** Dependencies (`node_modules`, Python `venv`) are not installed in this workspace, so typechecking, linting, and tests were not executed.

---

## 1. Folder Tree (Depth 3)

Excludes `node_modules`, `.git`, `.next`, `.venv`, `venv`, `__pycache__`, `dist`, `build`, and `.turbo`.

```text
apps/
  api/
    .agents/
    .claude/
    src/
    test/
    .env.example
    .gitattributes
    .oxlintrc.json
    .prettierrc
    AGENTS.md
    CLAUDE.md
    nest-cli.json
    package.json
    README.md
    tsconfig.build.json
    tsconfig.json
    vitest.config.e2e.ts
    vitest.config.ts
  web/
    public/
    src/
    .gitignore
    AGENTS.md
    components.json
    eslint.config.mjs
    next.config.ts
    package.json
    README.md
    tsconfig.json
  worker/
    app/
    tests/
    .env.example
    pyproject.toml
    README.md
    requirements.txt
docs/
  architecture/
    overview.md
  PROGRESS_LOG.md
infrastructure/
  docker/
    api.Dockerfile
    web.Dockerfile
    worker.Dockerfile
  redis/
    README.md
packages/
  api-contracts/
    src/
    package.json
    tsconfig.json
  config/
    src/
    package.json
    tsconfig.json
  database/
    prisma/
    src/
    package.json
    tsconfig.json
  shared/
    src/
    package.json
    tsconfig.json
  validators/
    src/
    package.json
    tsconfig.json
.env.example
.gitignore
docker-compose.yml
package.json
package-lock.json
README.md
turbo.json
```

---

## 2. Applications & Packages Overview

System runtime checked: Node.js `v24.19.0`, npm `11.17.0` (Python executable not accessible in current environment; `node_modules` and `apps/worker/venv` not installed).

### Top-Level Apps & Shared Packages

| Component | Path | Language & Version | Framework & Version | Package Manager | Scripts | Entry Point |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Root Monorepo** | `.` | Node `24.19.0` (Docker uses `node:20-alpine`) | Turborepo `^2.11.13` | npm workspaces (`11.17.0`) | `dev`, `build`, `lint`, `typecheck`, `dev:web`, `dev:api`, `dev:worker`, `db:generate`, `db:validate`, `db:push`, `db:studio` | `turbo.json` |
| **Frontend (`web`)** | `apps/web` | TypeScript `^5` | Next.js `16.4.6`, React `19.3.0`, Tailwind CSS `4.3.3` | npm workspaces | `dev` (`next dev`), `build` (`next build --webpack`), `start` (`next start`), `lint` (`eslint`) | `apps/web/src/app/layout.tsx`, `apps/web/src/app/page.tsx` (redirects to `/dashboard`) |
| **Backend (`api`)** | `apps/api` | TypeScript `^5.7.0` (`ES2023` target) | NestJS `^11.0.0`, Prisma Client `^6.2.0` | npm workspaces | `build`, `format`, `start`, `start:dev`, `start:debug`, `start:prod`, `lint`, `typecheck` | `apps/api/src/main.ts` (listens on `PORT` or `3001`, prefix `/api`) |
| **Worker (`worker`)** | `apps/worker` | Python `>=3.10` (Docker uses `python:3.11-slim`) | FastAPI `0.115.6` / `>=0.115.0`, Uvicorn `0.34.0` | `pip` (`requirements.txt` & `pyproject.toml`) | None defined (run via `uvicorn`) | `apps/worker/app/main.py` (`app`) |
| **Database (`@mrm/database`)** | `packages/database` | TypeScript `^5.7.0`, Prisma `^6.2.0` | Prisma ORM (`prismaSchemaFolder`) | npm workspaces | `generate`, `validate`, `push`, `studio` | `packages/database/src/index.ts`, `packages/database/prisma/schema.prisma` |
| **Shared (`@mrm/api-contracts`, `@mrm/config`, `@mrm/shared`, `@mrm/validators`)** | `packages/*` | TypeScript `^5.6.0`–`^5.7.0` | Zod `^3.24.0` (in `validators`) | npm workspaces | `typecheck` (`tsc --noEmit`) | `packages/*/src/index.ts` (currently unused by `apps/api` and `apps/web`) |
| **Infrastructure** | `infrastructure/`, `docker-compose.yml` | Docker | Redis `7-alpine` | Docker Compose | — | `docker-compose.yml` (Redis only); `infrastructure/docker/*.Dockerfile` |

### How to Run Locally (Windows PowerShell)

```powershell
# 1. Install JS dependencies and generate Prisma client
npm install
npm run db:generate

# 2. Start Redis (optional/needed for future queue workers)
docker compose up -d redis

# 3. Push schema to Neon/PostgreSQL (after creating .env from .env.example)
npm run db:push

# 4. Run Backend API (port 3001)
npm run dev:api

# 5. Run Frontend Web (port 3000)
npm run dev:web

# 6. Setup & Run Python Worker (port 8001)
cd apps/worker
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```

---

## 3. Environment Variables Audit

### Variables Read in Code vs `.env.example`

| Variable | Where Read in Code | Default in Code | In Root `.env.example`? | In App `.env.example`? | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `DATABASE_URL` | `packages/database/prisma/schema.prisma:3` | None | Yes | `apps/api/.env.example`: Yes | Matched |
| `JWT_SECRET` | `apps/api/src/common/guards/jwt-auth.guard.ts:15`, `apps/api/src/modules/auth/auth.service.ts:9` | Hardcoded dev secret string | Yes | `apps/api`: No | Matched (root) |
| `ENCRYPTION_KEY` | `apps/api/src/common/utils/crypto.util.ts:8` | Hardcoded dev key string | Yes | `apps/api`: No | Matched (root) |
| `GEMINI_API_KEY` | `apps/api/src/integrations/ai/gemini.provider.ts:11`, `apps/worker/app/core/config.py:11`, `apps/worker/app/ai/email_generator.py:24` | `""` | Yes | `apps/worker`: No (uses `GOOGLE_GEMINI_API_KEY` instead) | Name mismatch in `apps/worker/.env.example` |
| `AWS_ACCESS_KEY_ID` | `apps/api/src/integrations/email/ses.provider.ts:15` | `undefined` (simulation mode) | Yes | `apps/api`: No | Matched (root) |
| `AWS_SECRET_ACCESS_KEY` | `apps/api/src/integrations/email/ses.provider.ts:16` | `undefined` (simulation mode) | Yes | `apps/api`: No | Matched (root) |
| `AWS_REGION` | `apps/api/src/integrations/email/ses.provider.ts:14` | `'us-east-1'` | Yes | `apps/api`: No | Matched (root) |
| `WORKER_URL` | `apps/api/src/modules/ai-analysis/ai-analysis.service.ts:10`, `campaigns.service.ts:126`, `email-drafts.service.ts:12`, `website-audit.service.ts:8` | `'http://localhost:8001'` | Yes | `apps/api`: No | Matched (root) |
| `NEXT_PUBLIC_API_URL` | `apps/web/src/lib/api.ts:4`, `apps/web/src/lib/api-client.ts:4` | `'http://localhost:3001/api'` | Yes | — | Matched (root) |
| `REDIS_URL` | `apps/worker/app/core/config.py:10` | `'redis://localhost:6379'` | Yes | `apps/worker`: No | Matched (root) |
| `AWS_SES_FROM_EMAIL` | `apps/api/src/integrations/email/ses.provider.ts:64` | `'noreply@mrmoutreach.ai'` | **Missing** (root has `SES_FROM_EMAIL`) | No | **Used, missing from `.env.example`** |
| `API_PUBLIC_URL` | `apps/api/src/modules/campaigns/campaigns.service.ts:237` | `'http://localhost:3001/api'` | **Missing** | No | **Used, missing from `.env.example`** |
| `CORS_ORIGINS` | `apps/api/src/main.ts:16-17` | localhost list | **Missing** | No | **Used, missing from `.env.example`** |
| `PORT` | `apps/api/src/main.ts:33` | `3001` | **Missing** | No | **Used, missing from `.env.example`** |
| `ENVIRONMENT` | `apps/worker/app/core/config.py:9`, `apps/worker/app/main.py:28` | `'development'` | **Missing** | No | **Used, missing from `.env.example`** |
| `API_BASE_URL` | `apps/worker/app/core/config.py:12` | `'http://localhost:3001/api'` | **Missing** | `apps/worker`: Yes (`http://localhost:3001` without `/api`) | **Missing from root `.env.example`** |

### Variables in `.env.example` Files That Nothing Uses

| Variable | Defined In | Notes |
| :--- | :--- | :--- |
| `DIRECT_URL` | `.env.example` | Not referenced in `packages/database/prisma/schema.prisma` (`directUrl` is omitted) or anywhere in code. |
| `JWT_EXPIRATION` | `.env.example` | `auth.service.ts` hardcodes `{ expiresIn: '7d' }` instead of reading `JWT_EXPIRATION`. |
| `SES_FROM_EMAIL` | `.env.example` | Code reads `AWS_SES_FROM_EMAIL` (`ses.provider.ts:64`), not `SES_FROM_EMAIL`. |
| `OPENAI_API_KEY` | `apps/worker/.env.example` | No OpenAI integration exists in `apps/worker/app/` (only `openai==1.58.1` in `requirements.txt`). |
| `GOOGLE_GEMINI_API_KEY` | `apps/worker/.env.example` | Code reads `GEMINI_API_KEY`, not `GOOGLE_GEMINI_API_KEY`. |

---

## 4. Secret & `.gitignore` Check

### `.gitignore` Coverage

| Path Checked | Rule Matching | Status |
| :--- | :--- | :--- |
| `.env` | `.gitignore:14` (`.env`) | Ignored |
| `apps/api/.env`, `apps/worker/.env`, `packages/database/.env` | `.gitignore:14` (`.env`) | Ignored |
| `apps/web/.env.local` | `apps/web/.gitignore:34` (`.env*`) | Ignored |
| `*.pem`, `*.key`, `credentials.json`, `service-account*.json` | **No explicit rules in root `.gitignore`** | **Gap** (not ignored if created) |

### Working Tree & Git History Secret Scan

| Check | Scope | Result | File / Commit Evidence |
| :--- | :--- | :--- | :--- |
| Tracked `.env` / key files | `git ls-files` & working tree | **Clean** | Only `.env.example`, `apps/api/.env.example`, `apps/worker/.env.example` are tracked. |
| Committed `.env` / key files in history | `git log --all --name-only` (all 19 commits) | **Clean** | Only `.env.example` files appear in history. |
| Regex scan for live key patterns (`sk-`, `AKIA`, `AIza`, `ghp_`, `xox[bp]-`, `-----BEGIN`, `postgresql://...neon.tech`) | `git log --all -G` & working tree | **Clean** | No live provider keys or real connection strings found. |
| Pickaxe scan (`-S"SECRET"`, `-S"API_KEY"`, `-S"postgresql://"`) | `git log --all` | **Clean** | Matches only `.env.example` placeholders, NestJS skill docs, and `process.env` reads in `ses.provider.ts` (`fa8567b`), `jwt-auth.guard.ts` / `auth.service.ts` (`7a322a6`), `gemini.provider.ts` (`a139355`), and worker files. |
| Historical `.env.example` values | Commits `e9b6159`, `a139355` | **Clean** | All populated values are placeholder examples (e.g., `e9b6159` had placeholder `SMTP_*` and `JWT_SECRET` examples). |
| Hardcoded fallback secrets in source | Working tree | **Issue (Code)** | Hardcoded fallback dev secrets exist in `apps/api/src/common/guards/jwt-auth.guard.ts:15`, `apps/api/src/modules/auth/auth.service.ts:9`, and `apps/api/src/common/utils/crypto.util.ts:8` if env vars are unset. |

---

## 5. Database Schema & Migrations

- **ORM & Provider:** Prisma `^6.2.0`, PostgreSQL (`packages/database/prisma/schema.prisma`, using `prismaSchemaFolder` preview feature).
- **Migrations:** **None** — no `migrations/` directory exists in `packages/database/prisma/` or `apps/api/`. Schema changes rely on `prisma db push` (`npm run db:push`).
- **Dual Prisma Modules in API:** `apps/api/src/prisma/` (canonical `PrismaService` & `@Global()` `PrismaModule`) and `apps/api/src/database/prisma/` (re-exports `../../prisma/...`).

### Enums (`packages/database/prisma/enums/`)

| File | Enums |
| :--- | :--- |
| `ai-enums.prisma` | `AnalysisStatus`, `OpportunityPriority`, `DraftStatus` |
| `common-enums.prisma` | `UserRole`, `RecordStatus`, `JobStatus`, `ScrapeJobStatus`, `EmailStatus` |
| `email-enums.prisma` | `CampaignStatus`, `RecipientStatus`, `MessageStatus`, `EmailEventType`, `SuppressionReason` |
| `lead-enums.prisma` | `ActivityType`, `LeadStatus`, `LeadSourceType`, `ContactType`, `VerificationStatus` |

### Models (`packages/database/prisma/models/` — 28 Models across 26 Files)

| File | Model(s) | Table (`@@map`) | Org-Scoped (`organizationId`) | Key Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `organization.prisma` | `Organization` | `organizations` | Root tenant | Unique `slug` |
| `user.prisma` | `User` | `users` | No | Unique `email` |
| `membership.prisma` | `Membership` | `memberships` | Yes | Unique `[organizationId, userId]`, `role: UserRole` |
| `lead.prisma` | `Lead` | `leads` | Yes | Soft delete (`deletedAt`), `verificationStatus`, `status` |
| `lead-contact.prisma` | `LeadContact` | `lead_contacts` | Yes | Linked to `Lead` |
| `lead-activity.prisma` | `LeadActivity` | `lead_activities` | No (via `leadId`) | Activity timeline & tasks |
| `lead-note.prisma` | `LeadNote` | `lead_notes` | Yes | Linked to `Lead` & `User` |
| `lead-source.prisma` | `LeadSource` | `lead_sources` | No (via `leadId`) | Import provenance |
| `lead-tag.prisma` | `LeadTag`, `LeadTagAssignment` | `lead_tags`, `lead_tag_assignments` | Yes (`LeadTag`) | Unique `[organizationId, name]`, `[leadId, tagId]` |
| `website-audit.prisma` | `WebsiteAudit` | `website_audits` | Yes | Scores + `evidence` JSON |
| `ai-analysis.prisma` | `AiAnalysis` | `ai_analyses` | Yes | Token counts & `estimatedCost` |
| `service-offering.prisma` | `ServiceOffering` | `service_offerings` | Yes | Unique `[organizationId, slug]` |
| `saved-view.prisma` | `SavedView` | `saved_views` | Yes | Stores filter/column configs |
| `email-template.prisma` | `EmailTemplate` | `email_templates` | Yes | Subject/body templates |
| `email-draft.prisma` | `EmailDraft` | `email_drafts` | Yes | Approval workflow (`DraftStatus`) |
| `campaign.prisma` | `Campaign` | `campaigns` | Yes | Linked to `SmtpAccount` / `SendingAccount` |
| `campaign-recipient.prisma` | `CampaignRecipient` | `campaign_recipients` | Yes | Unique `[campaignId, normalizedEmail]` |
| `sending-account.prisma` | `SendingAccount` | `sending_accounts` | Yes | SES/SMTP abstraction (unused by services) |
| `smtp-account.prisma` | `SmtpAccount` | `smtp_accounts` | Yes | `passwordEncrypted` (AES-256-GCM) |
| `email-log.prisma` | `EmailLog` | `email_logs` | Yes | Used by `CampaignsService` |
| `email-message.prisma` | `EmailMessage` | `email_messages` | Yes | `providerMessageId` unique (unused) |
| `email-event.prisma` | `EmailEvent` | `email_events` | Yes | `providerEventId` unique (unused) |
| `suppression.prisma` | `Suppression`, `UnsubscribeToken` | `suppressions`, `unsubscribe_tokens` | Yes | Unique `[organizationId, normalizedEmail]`, `tokenHash` unique (`UnsubscribeToken` unused) |
| `scrape-job.prisma` | `ScrapeJob` | `scrape_jobs` | Yes | Unused by services |
| `automation-job.prisma` | `AutomationJob` | `automation_jobs` | Yes | Unused by services |
| `usage-record.prisma` | `UsageRecord` | `usage_records` | Yes | Unused by services (`UsageService` queries `AiAnalysis`/`EmailLog`) |
| `audit-log.prisma` | `AuditLog` | `audit_logs` | Yes | Unused by services |

---

## 6. Tests, CI, Linting & Formatting Setup

| Category | Item | Location | Status / Notes |
| :--- | :--- | :--- | :--- |
| **Unit Tests (API)** | `AppController` spec | `apps/api/src/app.controller.spec.ts` | Scaffolded default `"Hello World!"` test only. |
| **E2E Tests (API)** | `AppController (e2e)` | `apps/api/test/app.e2e-spec.ts` | Scaffolded default `GET /` test only; uses `supertest`. |
| **Test Runner Config (API)** | Vitest configs | `apps/api/vitest.config.ts`, `apps/api/vitest.config.e2e.ts` | `vitest` is **not** in `apps/api/package.json` dependencies or scripts. |
| **Tests (Web)** | — | — | **Missing** (no `*.test.*` or `*.spec.*` files in `apps/web`). |
| **Tests (Worker)** | `tests/__init__.py` | `apps/worker/tests/` | Empty package; `pytest` & `pytest-asyncio` listed in `pyproject.toml` `[project.optional-dependencies].dev`, no tests written. |
| **CI/CD** | GitHub Actions / GitLab CI | — | **Missing** (no `.github/workflows`, `.gitlab-ci.yml`, etc.). |
| **Linting (API)** | ESLint + Oxlint | `apps/api/package.json`, `apps/api/.oxlintrc.json` | `lint` script runs `eslint "{src,apps,libs,test}/**/*.ts" --fix`, but no `eslint.config.*` exists in `apps/api`; `.oxlintrc.json` exists with `typescript/no-floating-promises: error`. |
| **Linting (Web)** | ESLint 9 | `apps/web/eslint.config.mjs` | Uses `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript`. |
| **Linting (Worker)** | — | — | **Missing** (no `ruff`, `flake8`, `black`, or `mypy` config). |
| **Formatting** | Prettier | `apps/api/.prettierrc` | `singleQuote: true`, `trailingComma: "all"`; `prettier` is not listed in `apps/api/package.json` `devDependencies`. |

---

## 7. Security Quick Scan

### Frontend (`apps/web`)

| Category | Item | Status | Evidence |
| :--- | :--- | :--- | :--- |
| **UI & Mobile** | Responsive breakpoints & mobile navigation | **Partial** | `sm:`/`md:`/`lg:` classes used in pages (`42` matches), but sidebar is `hidden md:flex` in `apps/web/src/app/(dashboard)/layout.tsx` with no mobile drawer/hamburger menu (`0` `md:hidden` matches). |
| **Forms** | Client-side schema validation & form library | **Partial** | `react-hook-form`, `@hookform/resolvers`, and `zod` are installed in `apps/web/package.json`, but `0` files use `useForm`/`zodResolver`. Forms use manual `useState` checks (e.g., `apps/web/src/app/(auth)/login/page.tsx`). |
| **Security & Storage** | Token & tenant storage | **Partial / Weak** | JWT (`mrm_token`) and `mrm_org_id` stored in `localStorage` (`apps/web/src/lib/auth-api.ts:48-52`, `apps/web/src/lib/api.ts:12-19`), exposed to XSS; no `HttpOnly` cookies. |
| **Security & Storage** | Route protection / middleware | **Partial** | No `middleware.ts` (`apps/web/src/middleware.ts` missing). `apps/web/src/app/(dashboard)/layout.tsx` redirects to `/login` client-side only; `api-client.ts` omits the auth interceptor used in `api.ts`. |
| **Security & Storage** | XSS in HTML previews | **Missing (Vulnerable)** | `dangerouslySetInnerHTML` used without sanitization (`DOMPurify` absent) in `apps/web/src/components/email/email-studio-workspace.tsx:448` and `apps/web/src/components/email/templates-manager.tsx:472`. |
| **Accessibility & Privacy UX** | ARIA attributes, image `alt`, labels | **Partial** | `19` `<Label htmlFor=...>` matches exist, but `0` `aria-*` attributes and `0` `alt=` attributes across `apps/web/src`. |
| **Accessibility & Privacy UX** | Cookie consent / Privacy Policy / Terms links | **Missing** | `0` matches for cookie banner, privacy policy, or terms of service in `apps/web/src`. |
| **Performance & Release Hygiene** | `next/image`, dynamic imports, SEO metadata, `console.log` | **Partial** | `0` `next/image` or `next/dynamic` usages; root `apps/web/src/app/layout.tsx:15` still has `"Create Next App"` metadata; `8` `console.log`/`console.error` calls remain; `robots.txt`/`sitemap.xml` missing. |

### Backend (`apps/api` & `apps/worker`)

| Category | Item | Status | Evidence |
| :--- | :--- | :--- | :--- |
| **Authentication & Sessions** | Password hashing | **Present** | `scryptSync` with 16-byte random salt, `timingSafeEqual`, and dummy hash check for non-existent users (`apps/api/src/common/utils/password.util.ts`, `apps/api/src/modules/auth/auth.service.ts:91-93`). |
| **Authentication & Sessions** | JWT signing & secret enforcement | **Partial** | `jsonwebtoken` (`7d` expiry), but `JWT_SECRET` falls back to a hardcoded string (`apps/api/src/common/guards/jwt-auth.guard.ts:15`, `apps/api/src/modules/auth/auth.service.ts:9`). No refresh tokens, revocation, or `forgot-password` backend endpoint. |
| **Authentication & Sessions** | Endpoint authentication coverage | **Missing** | `JwtAuthGuard` is only applied to `auth/me`, `saved-views`, `service-offerings`, and `usage/analytics`. All other controllers (`leads`, `campaigns`, `smtp-accounts`, `contacts`, `email-drafts`, `email-templates`, `suppressions`, `dashboard`, `ai-analysis`, `website-audit`) are unauthenticated. |
| **Authentication & Sessions** | Worker authentication | **Missing** | `apps/worker/app/main.py` exposes `/ai/generate-email`, `/jobs/audit`, `/jobs/analyze` with zero auth/shared-secret verification. |
| **Authorization & BOLA/IDOR** | RBAC (`UserRole`) enforcement | **Missing** | `UserRole` (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`) exists in schema and is returned in `/auth/me`, but no `@Roles()` decorator or `RolesGuard` exists. |
| **Authorization & BOLA/IDOR** | Tenant isolation (`organizationId`) | **Missing (Vulnerable)** | Controllers trust client-supplied `@Headers('x-organization-id')` without membership verification; `TenantGuard` (`apps/api/src/common/guards/tenant.guard.ts`) and `@CurrentOrg` (`tenant.decorator.ts`) prioritize the header over `req.user.organizationId`; services fall back to `prisma.organization.findFirst()` via `resolveOrgId` / `getOrCreateDefaultOrgId`. |
| **Authorization & BOLA/IDOR** | IDOR on single-record queries | **Missing (Vulnerable)** | Several lookups/updates query by `id` alone without `organizationId`: `campaigns.service.ts:185` (`updateDraft`), `leads.service.ts:507` (`toggleActivityComplete`), `website-audit.service.ts:13` (`auditLead`), `ai-analysis.service.ts:84` (`analyzeLead`), `email-drafts.service.ts:228` (`sendTestEmail`). |
| **Injection & Validation** | Request DTO validation | **Present** | Global `ValidationPipe({ whitelist: true, transform: true })` in `apps/api/src/main.ts:9` with `class-validator` DTOs. |
| **Injection & Validation** | SQL / HTML / CSV / SSRF injection | **Partial (Vulnerable)** | Prisma parameterizes SQL, **but**: (1) Reflected XSS in `suppressions.controller.ts:51-85` (`email` query param interpolated into HTML); (2) Unescaped lead fields in `renderEmailTemplate` (`email-renderer.util.ts:284-317`); (3) CSV formula injection in `leads.service.ts:647` (`exportCsv`); (4) SSRF in `apps/worker/app/services/website/auditor.py:12` (`follow_redirects=True, verify=False`) and `smtp-accounts.service.ts:108` (`testConnection`). |
| **Database & Tenant Security** | Credential encryption at rest | **Partial** | SMTP passwords use AES-256-GCM (`apps/api/src/common/utils/crypto.util.ts`), but `ENCRYPTION_KEY` falls back to a hardcoded string and uses a static salt (`'mrm-salt'`). |
| **Uploads & Webhooks** | CSV upload restrictions | **Present** | `5MB` file size limit and `.csv` extension filter in `apps/api/src/modules/leads/leads.controller.ts:116-124`. |
| **Uploads & Webhooks** | SNS / Email webhooks | **Missing** | No SNS webhook controller/signature verification exists. |
| **CORS & Production Config** | CORS policy | **Missing (Vulnerable)** | `apps/api/src/main.ts:19-27` returns `callback(null, true)` in **both** `if` and `else` branches with `credentials: true`; `allowedHeaders` also omits `x-organization-id`. |
| **CORS & Production Config** | Security headers, rate limiting, TLS | **Missing** | No `helmet`, no `@nestjs/throttler` / rate limiting, and `email-drafts.service.ts:220` sets `tls: { rejectUnauthorized: false }`. |
| **Logging** | Structured logging & error exposure | **Partial** | Nest `Logger` used in `22` places, but `AllExceptionsFilter` (`apps/api/src/common/filters/http-exception.filter.ts`) logs raw exception JSON and returns `exception.getResponse()`; `smtp-accounts.service.ts:122` leaks `err.message`. `AuditLog` table is never written to. |
| **Privacy & Email Compliance** | Suppression list & unsubscribe | **Partial** | Suppression blocklist check works in `campaigns.service.ts:242`, **but** outbound emails lack an unsubscribe link and `List-Unsubscribe` header; public `GET /suppressions/unsubscribe` takes raw `email` + `orgId` without verifying `UnsubscribeToken` (allowing unauthorized unsubscribes). |
| **Security Testing** | Automated security / auth tests | **Missing** | No auth, tenant-isolation, or security tests exist. |

---

## 8. Planned Features vs Current Implementation

| Planned Part | Status | What Exists | Gaps / Missing |
| :--- | :--- | :--- | :--- |
| **Auth and roles** | **Partial** | `register`, `login`, `me` with JWT (`apps/api/src/modules/auth/`), `UserRole` enum, login/register UI pages. | No global `JwtAuthGuard`, no RBAC guards (`OWNER`/`ADMIN`/`MEMBER`/`VIEWER`), no forgot/reset password backend or UI logic (`/forgot-password` is a stub), no refresh tokens. |
| **Lead import & templates** | **Partial** | CSV upload preview/commit with duplicate detection (`leads.controller.ts`, `csv-parser.util.ts`, `import-csv-dialog.tsx`); `EmailTemplate` CRUD & starter seeding (`email-templates/`). | `/imports` page & `imports` module are stubs; no Excel (`.xlsx`) import; no downloadable CSV import template verified. |
| **Area search** | **Missing** | `ScrapeJob` Prisma model, empty `scraper` module (`apps/api/src/modules/scraper/`), `apps/worker/app/scrapers/__init__.py`. | No Google Maps / Places / directory search or scraping logic anywhere. |
| **Website classification** | **Missing** | Basic keyword checks (`has_booking`, `has_ecommerce`) in `auditor.py`. | No website classification model/pipeline or category tagging. |
| **Enrichment** | **Missing** | `LeadContact` CRUD (`contacts/`), `LeadSource` model. | No automated enrichment (email/phone/social discovery from websites). |
| **Email validation** | **Missing** | `VerificationStatus` enum (`UNKNOWN`, `VALID`, `INVALID`, `RISKY`) on `Lead` model. | No syntax/MX/SMTP validation service; field is never updated. |
| **Excel export** | **Partial** | CSV export endpoint (`GET /leads/export`) in `leads.controller.ts` & `leads.service.ts`. | Outputs `.csv` only (no `.xlsx` / Excel formatting); `escapeCsv` lacks formula-injection protection. |
| **AI audit** | **Present (Sync)** | `WebsiteAudit` (`auditor.py` via `httpx` + BeautifulSoup) + `AiAnalysis` (`business_analyzer.py` via `gemini-2.0-flash` with fallback), plus `AnalysisHubView` & `AiIntelligencePanel` UI. | Runs synchronously over HTTP instead of Playwright/Redis Streams; `GeminiProvider` in API is a hardcoded stub; no auth on worker. |
| **Draft emails** | **Present** | `EmailDraft` CRUD, approve/reject/regenerate, test send (`email-drafts/`), `EmailStudioWorkspace` UI, and `email_generator.py` in worker. | Campaign `generateDrafts` calls worker sequentially per lead; fallback copy silently counts as generated. |
| **Campaigns & SES sending** | **Partial** | `Campaign` CRUD, SMTP sending via `nodemailer`, open pixel tracking (`campaigns.service.ts`), `SesProvider` (`ses.provider.ts`) with `GetSendQuotaCommand` & `SendEmailCommand`. | `SesProvider` is **not wired** into `CampaignsService` (only used by `UsageService` for quota check); sending is synchronous in HTTP request (no BullMQ/Redis queue); `usedToday` never resets daily; `sending-accounts` module & `/sending-accounts` page are stubs. |
| **SNS webhooks** | **Missing** | `EmailMessage` and `EmailEvent` Prisma models, empty `email-events` module. | No SNS HTTP endpoint, no SNS signature verification, no bounce/complaint ingestion. |
| **Unsubscribe** | **Partial** | `SuppressionsModule` CRUD + bulk import + `GET /suppressions/unsubscribe`, `UnsubscribeToken` Prisma model, `SuppressionsManager` UI. | Outbound emails do not include unsubscribe links or `List-Unsubscribe` headers; public endpoint does not use `UnsubscribeToken` and has reflected XSS. |
| **Dashboards** | **Present** | `DashboardService` overview + `Cmd+K` global search (`dashboard/`), `UsageService` analytics (`usage/`), `dashboard/page.tsx`, `AnalyticsDashboard`, `SavedViews`, `ServiceOfferings`. | `UsageRecord` table is unused; `dashboard/page.tsx` and other pages still have `console.log`s. |
| **Prompt agent** | **Missing** | `customPromptGuide` text field on campaign/email generation (`email_generator.py`). | No conversational or autonomous prompt agent. |
| **Public website** | **Missing** | `apps/web/src/app/page.tsx` immediately redirects to `/dashboard`. | No public landing page, pricing, privacy policy, or terms pages. |

---

## 9. Summary & Next Steps

### (a) Five Most Urgent Problems

1. **Missing Authentication on API & Worker:** Only 4 controllers/routes use `JwtAuthGuard`; `leads`, `campaigns`, `smtp-accounts`, `suppressions`, `contacts`, `email-drafts`, `email-templates`, `dashboard`, `ai-analysis`, `website-audit`, and the entire Python worker (`apps/worker/app/main.py`) are publicly accessible without auth.
2. **Broken Multi-Tenant Isolation (IDOR / BOLA):** Controllers accept client-controlled `x-organization-id` headers without membership checks, fall back to `prisma.organization.findFirst()` when omitted, and perform several single-record lookups/updates by `id` alone without `organizationId`.
3. **Hardcoded Fallback Secrets:** `JWT_SECRET` (`jwt-auth.guard.ts`, `auth.service.ts`) and `ENCRYPTION_KEY` (`crypto.util.ts`) fall back to hardcoded strings in source code, allowing token forgery or SMTP password decryption if unset in production.
4. **Injection & SSRF Vulnerabilities:** Reflected XSS on `GET /api/suppressions/unsubscribe`, unsanitized `dangerouslySetInnerHTML` in the web email studio/template previews, unescaped lead data in `renderEmailTemplate`, CSV formula injection in `exportCsv`, and unrestricted SSRF in `apps/worker/app/services/website/auditor.py` (`follow_redirects=True, verify=False`).
5. **Broken CORS & Unfinished Email Compliance/Delivery:** `apps/api/src/main.ts` allows all origins with `credentials: true` while omitting `x-organization-id` from `allowedHeaders`; outbound campaign emails lack unsubscribe links/`List-Unsubscribe` headers, run synchronously inside HTTP requests, and `SesProvider` is not wired into campaign sending.

### (b) What Is Safe to Keep

- **Multi-file Prisma Schema (`packages/database/prisma/`):** Well-structured domain models (`Lead`, `Membership`, `Campaign`, `Suppression`, `UnsubscribeToken`, `ServiceOffering`, `SavedView`, `AiAnalysis`, `WebsiteAudit`) with proper indexes and `organizationId` columns.
- **Password & Crypto Primitives:** `apps/api/src/common/utils/password.util.ts` (`scryptSync` + random salt + `timingSafeEqual` + dummy check) and AES-256-GCM structure in `crypto.util.ts` (once hardcoded fallback key is removed).
- **Global Input Validation & Upload Guards:** `ValidationPipe({ whitelist: true, transform: true })` in `main.ts`, `class-validator` DTOs, and the 5MB/`.csv` multer filter in `leads.controller.ts`.
- **Worker Gemini AI & Website Audit Modules:** `apps/worker/app/ai/business_analyzer.py`, `email_generator.py`, and `auditor.py` (once SSRF IP blocking and worker shared-secret auth are added).
- **Core CRM & Studio UI Components:** `LeadsManager`, `ImportCsvDialog`, `LeadDetailSheet`, `LeadContactsPanel`, `AnalysisHubView`, `AnalyticsDashboard`, `TemplatesManager`, `SuppressionsManager`, `CommandMenu`, and `ServiceOfferingsManager` (with `DOMPurify` added for HTML previews).

### (c) Questions for You

1. **Tenant Switching:** Should a user ever belong to multiple organizations and switch via `x-organization-id` (requiring a `Membership` DB check), or should `organizationId` come strictly from the signed JWT?
2. **Email Sending Architecture:** Do you want `CampaignsService` wired to `SesProvider` and BullMQ/Redis queues now, or keep SMTP + SES side-by-side with `SendingAccount`?
3. **Database Migrations:** Are you ready to switch from `prisma db push` to tracked Prisma migrations (`prisma migrate dev`) before production?
4. **Public Website & Area Search Scope:** Is the public marketing site going in `apps/web` (e.g., `(marketing)` route group) or a separate repo, and which provider (e.g., Google Places API vs Playwright scraping) do you intend for area search?
