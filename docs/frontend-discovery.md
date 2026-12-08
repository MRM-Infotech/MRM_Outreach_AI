# Frontend Discovery Report — MRM_Outreach_AI (Step 0)

**Date:** 2026-12-08  
**Branch / Base Commit:** `main` (`01e8cb3` + Step 1 foundation baseline)  
**Scope:** Full read-only discovery of `apps/web`, `apps/api`, `packages/database/prisma`, `.env.example`, and git history (last 20 commits).

---

## 1. Frontend Architecture & Folder Tree

- **Framework:** Next.js `16.4.6` (App Router, `--webpack` build), React `19.3.0`, TypeScript `^5` (`strict: true`), Tailwind CSS `4.3.3`
- **Package Manager:** `npm.cmd` (`npm@11.17.0` workspaces, Turborepo `^2.11.13`)
- **Theme Tokens (`apps/web/src/app/globals.css`):** Light Indigo Enterprise UI
  - Canvas: `#F8F7FC`, Surface: `#FFFFFF`, Low Surface: `#F5F2FF`, High Surface: `#EAE6F4`, Subtle Border: `#E3E0F4`
  - Primary Indigo: `#3525CD` (contrast on `#FFFFFF` = **8.27:1**, AAA), Hover: `#4F46E5`, Tint: `#F2EFFF`
  - Ink Primary: `#1B1B24` (**17.4:1**), Ink Muted: `#464555` (**9.5:1**)
  - Semantic Chips: Success `#DCFCE7`/`#14532D` (**9.2:1**), Warning `#FEF3C7`/`#78350F` (**7.8:1**), Danger `#FFDAD6`/`#93000A` (**7.4:1**), Info `#DBEAFE`/`#1E3A8A` (**8.4:1**)
  - Typography: `Red Hat Text` (`--font-headline`), `Radio Canada Big` (`--font-body`), `Red Hat Mono` (`--font-mono`)
- **Frontend Env Variables:** `NEXT_PUBLIC_API_URL` (default `http://localhost:3001/api`), `NEXT_PUBLIC_ENABLE_DEMO_FIXTURES` (dev-only), planned `NEXT_PUBLIC_USE_MOCKS` (dev/test-only MSW flag) and public business details (`NEXT_PUBLIC_BUSINESS_NAME`, `NEXT_PUBLIC_BUSINESS_ADDRESS`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`).

```text
apps/web/src/
├── app/
│   ├── (auth)/               # forgot-password, login, register, layout
│   ├── (dashboard)/          # /, /dashboard, /leads, /leads/[id], /leads/import, /imports,
│   │                         # /templates, /agent, /analysis, /analysis/[id], /analytics,
│   │                         # /campaigns, /campaigns/new, /campaigns/[id], /email-studio,
│   │                         # /email-studio/[id], /pipeline, /sending-accounts, /services,
│   │                         # /settings, /settings/organization, /settings/profile, /suppressions
│   ├── api/health/route.ts
│   ├── error.tsx, loading.tsx, not-found.tsx, layout.tsx, globals.css, icon.svg, favicon.ico
│   └── privacy/, terms/, unsubscribe/
├── components/
│   ├── agent/PromptAgentWorkspace.tsx
│   ├── analysis/{ai-intelligence-panel,analysis-hub-view}.tsx
│   ├── analytics/analytics-dashboard.tsx
│   ├── campaigns/CampaignsWorkspace.tsx
│   ├── email/{email-studio-workspace,suppressions-manager,templates-manager}.tsx
│   ├── forms/DemoBaselineForm.tsx
│   ├── imports/scrape-jobs-panel.tsx
│   ├── layout/{AppShell,command-menu,cookie-consent-banner,site-footer}.tsx
│   ├── leads/{EmailStatusBadge,LeadsWorkspace,import-csv-dialog,lead-contacts-panel,lead-detail-sheet,leads-manager}.tsx
│   ├── settings/{SettingsWorkspace,service-offerings-manager}.tsx
│   ├── templates/TemplateMapperStudio.tsx
│   └── ui/{badge,button,card,dialog,FormField,GlassCard,input,label,table,textarea}.tsx
└── lib/
    ├── api.ts, api-client.ts, env.ts, utils.ts, providers.tsx, templateFields.ts, agentTypes.ts
    └── *-api.ts (auth, analysis, analytics, campaigns, contacts, dashboard, email-studio, leads, saved-views, scrape-jobs, services, smtp, suppressions, templates)
```

---

## 2. Existing Screen Inventory (Done / Partial / Missing)

| Planned Screen / Area | Current Route(s) | Status | Notes |
|---|---|---|---|
| **Role-Based Home Shell** | `/` (`(dashboard)/page.tsx`) | **Partial** | Step 1 shell exists with Light Indigo; needs auth context, `useCan`, real role-based widgets, and MSW mock integration. |
| **Auth: Login / Register** | `/login`, `/register` | **Partial** | Dark broken theme (`.glass-card`/`.btn-lime` undefined), no validated redirect target, no silent refresh flow. |
| **Auth: Forgot / Reset / Verify / Profile / Team** | `/forgot-password`, `/settings/profile`, `/settings/organization` | **Missing / Stub** | `/forgot-password` is a fake `setTimeout` stub; `/settings/profile` & `/settings/organization` are 8-line empty stubs; `/verify-email`, `/reset-password`, and `/admin/users` missing. |
| **Leads Table & Bulk Actions** | `/leads` (`LeadsWorkspace.tsx`) | **Partial** | Dark text on white `GlassCard` (unreadable), client-side filter on max 100 leads, no sorting/pagination/column visibility/bulk actions/Viewer email masking. |
| **Lead Detail** | `/leads/[id]` | **Missing (Stub)** | 8-line empty stub page; needs full provenance, 6 website checks, email check history, audit gaps+evidence, manual overrides. |
| **Import Wizard** | `/imports`, `/leads/import` | **Partial** | Duplicate routes; CSV preview/commit exists inside dialog, no 20-row mapping wizard, no XLSX import, no rejected-row report download. |
| **Templates** | `/templates` (`TemplateMapperStudio.tsx`) | **Partial** | Broken dark text/undefined `.glass-card`; creates JSON export templates only, no edit/delete, immediate download causes 404 before worker finishes. |
| **Area Search** | *(None)* | **Missing** | No dedicated `/search` (area search) route or run list/grid coverage UI. |
| **Email Analysis & Export Builder** | `/leads`, `/templates` | **Partial** | 4-state `EmailStatusBadge` exists, but no UI calls `POST /api/leads/validate-emails`, no risky-email confirmation dialog, no dedicated Export Builder/History (`GET /api/exports` never called). |
| **AI Audit View** | `/analysis`, `/analysis/[id]` | **Partial** | Dark cards on light shell; `"View Report"` re-triggers billable `forceFresh=true`; `/analysis/[id]` is an 8-line stub. |
| **Draft Review Queue & Settings** | `/email-studio`, `/email-studio/[id]`, `/services` | **Partial** | `/email-studio` dark theme; `/email-studio/[id]` is a stub; no keyboard shortcuts, no side-by-side audit evidence, no draft settings (tone/language/length/signature). |
| **Campaigns List / Builder / Detail** | `/campaigns`, `/campaigns/new`, `/campaigns/[id]` | **Broken / Stub** | `CampaignsWorkspace` calls 404 `/api/drafts` and `/api/campaigns/:id/{start,pause}` and reads nonexistent fields; `/campaigns/new` & `/campaigns/[id]` are 8-line stubs. |
| **Sending Domains / Identities** | `/sending-accounts` | **Missing (Stub)** | 8-line empty stub; no SPF/DKIM/DMARC check display or warm-up stage. |
| **Suppression List** | `/suppressions`, `/settings` | **Partial** | `/suppressions` works (dark theme); `/settings` fails to parse `{ entries }` response. |
| **Analytics Dashboard** | `/dashboard`, `/analytics`, `/pipeline` | **Partial** | `/dashboard` has broken white-on-white contrast; `/analytics` uses undefined shadcn tokens; charts lack text/table alternatives. |
| **Prompt Agent** | `/agent` (`PromptAgentWorkspace.tsx`) | **Partial** | Wired to all 5 `/api/agent/*` endpoints, but dark text on light canvas; missing clarifying-question reply UX & export polling. |
| **Jobs View & Activity Log & API Keys** | `/settings` | **Missing** | No `/jobs` view, no `/activity` (`GET /api/audit-logs`) screen, no API keys management UI. |
| **Public Website** | `/privacy`, `/terms`, `/unsubscribe` | **Partial / Missing** | Dark theme, no separate public layout/homepage (`/public` or marketing landing vs app), missing `/how-it-works`, `/features`, `/compliance`, `/cookies`, `/contact`, `/data-deletion`; `/unsubscribe` auto-POSTs on GET instead of waiting for user confirmation. |

---

## 3. Backend Endpoint Inventory (`apps/api/src`)

Global prefix: `/api` (excluded: `GET /healthz`, `GET /readyz`). Global guards: `JwtAuthGuard` + `RolesGuard`. Auth cookie: `access_token` (`HttpOnly`, `Secure` in prod, `SameSite=none` in prod / `lax` in dev). **Note:** `POST /api/auth/login` and `/register` ALSO return `accessToken` in JSON body (recorded in `docs/api-gaps.md`).

| Method & Path | Auth / Roles | Request Shape | Response Shape | Controller File |
|---|---|---|---|---|
| `GET /api/health`, `/healthz` | Public | — | `{ status: 'ok', timestamp }` | `app.controller.ts` |
| `GET /readyz` | Public | — | `{ status, checks: { database, redis, worker } }` | `app.controller.ts` |
| `POST /api/auth/register` | Public | `{ name, email, password, organizationName? }` | Sets `access_token` cookie + `{ accessToken, user, organization }` | `auth.controller.ts` |
| `POST /api/auth/login` | Public | `{ email, password }` | Sets `access_token` cookie + `{ accessToken, user, organization }` | `auth.controller.ts` |
| `POST /api/auth/logout` | Public | — | Clears cookie + `{ message }` | `auth.controller.ts` |
| `GET /api/auth/me` | Authenticated | — | `{ id, name, email, organization, memberships: [{ id, role, organizationId, organizationName }] }` | `auth.controller.ts` |
| `GET /api/leads` | Authenticated | Query: `search, status, category, location, hasEmail, hasWebsite, page, limit` | `{ data: Lead[], meta: { total, page, limit, totalPages } }` | `leads.controller.ts` |
| `GET /api/leads/filters/options` | Authenticated | — | `{ categories, locations, statuses }` | `leads.controller.ts` |
| `GET /api/leads/export` | Authenticated *(allows VIEWER!)* | Query filters | `text/csv` attachment | `leads.controller.ts` |
| `GET /api/leads/:id` | Authenticated | — | `Lead` with contacts/notes/audits/analyses/activities | `leads.controller.ts` |
| `POST /api/leads` | OWNER, ADMIN, MEMBER | `CreateLeadDto` | `Lead` | `leads.controller.ts` |
| `PATCH /api/leads/:id` | OWNER, ADMIN, MEMBER | `updateLeadZodSchema` | `Lead` | `leads.controller.ts` |
| `DELETE /api/leads/:id` | OWNER, ADMIN, MEMBER | — | `{ deleted: true }` | `leads.controller.ts` |
| `POST /api/leads/bulk/status` | OWNER, ADMIN, MEMBER | `{ ids, status }` | `{ count }` | `leads.controller.ts` |
| `POST /api/leads/bulk/delete` | OWNER, ADMIN | `{ ids }` | `{ count }` | `leads.controller.ts` |
| `POST /api/leads/validate-emails` | OWNER, ADMIN, MEMBER | `{ leadIds: uuid[] }` | `{ checked, results }` | `leads.controller.ts` |
| `POST /api/leads/import/preview` | OWNER, ADMIN, MEMBER | `multipart/form-data` `.csv` (`file`, <=5MB) | `{ headers, totalRows, validRows, duplicateRows, invalidRows, previewRows }` | `leads.controller.ts` |
| `POST /api/leads/import/commit` | OWNER, ADMIN, MEMBER | `{ duplicateStrategy, rows }` | `{ imported, updated, skipped }` | `leads.controller.ts` |
| `PATCH /api/leads/:id/stage` | OWNER, ADMIN, MEMBER | `{ status }` | `Lead` | `leads.controller.ts` |
| `GET/POST /api/leads/:id/activities`, `PATCH /api/leads/activities/:id/toggle` | Auth / MEMBER+ | Activity payload | `LeadActivity[]` / `LeadActivity` | `leads.controller.ts` |
| `GET/POST/PATCH/DELETE /api/contacts/*` | Auth / MEMBER+ | Contact DTO | `LeadContact[]` / `LeadContact` | `contacts.controller.ts` |
| `GET/POST/PATCH/DELETE /api/saved-views/*` | Auth / MEMBER+ | SavedView DTO | `SavedView[]` / `SavedView` | `saved-views.controller.ts` |
| `GET/POST /api/scrape-jobs`, `GET /api/scrape-jobs/:id` | Auth / MEMBER+ | `{ targetUrls, enqueueEnrichment }` | `ScrapeJob[]` / `ScrapeJob` | `scrape-jobs.controller.ts` |
| `GET/POST /api/templates` | Auth / MEMBER+ | `{ name, headers, columnMapping }` | `Template[]` / `{ template }` | `templates.controller.ts` |
| `GET/POST /api/exports`, `GET /api/exports/:exportId/download` | Auth *(allows VIEWER!)* | `{ templateId?, filters?, selectedColumns? }` | `ExportJob[]` / `{ exportId, status, downloadUrl }` / `.xlsx` stream | `exports.controller.ts` |
| `POST/GET /api/website-audit/lead/:leadId` | MEMBER+ / Auth | — | `WebsiteAudit` | `website-audit.controller.ts` |
| `GET /api/ai-analysis`, `POST /api/ai-analysis/lead/:leadId` | Auth / MEMBER+ | `{ forceFresh? }` | Leads+analyses / `{ audit, analysis }` | `ai-analysis.controller.ts` |
| `GET/PATCH/POST /api/email-drafts/*` (`approve`, `reject`, `regenerate`, `send-test`) | Auth / MEMBER+ | Subject/body/SMTP ID | `EmailLog[]` / `EmailLog` | `email-drafts.controller.ts` |
| `GET/POST/PATCH/DELETE /api/email-templates/*` | Auth / MEMBER+ | Template DTO | `EmailTemplate[]` / `EmailTemplate` | `email-templates.controller.ts` |
| `GET/POST /api/campaigns`, `GET :id`, `POST :id/generate-drafts`, `PATCH emails/:emailLogId`, `POST :id/send` | Auth / MEMBER+ | Campaign DTO | `Campaign[]` / `Campaign` / send summary | `campaigns.controller.ts` |
| `GET/POST/DELETE /api/smtp-accounts/*`, `POST :id/test` | Auth *(GET allows VIEWER!)* / ADMIN+ | SMTP DTO | `SmtpAccount[]` / test result | `smtp-accounts.controller.ts` |
| `GET/POST/DELETE /api/suppressions/*`, `POST bulk` | Auth / MEMBER+ | `{ email, reason, details? }` | `{ entries, stats }` / `Suppression` | `suppressions.controller.ts` |
| `GET/POST /api/public/unsubscribe` | Public | Query/Body `token` | HTML / `{ unsubscribed, email }` | `public-unsubscribe.controller.ts` |
| `POST /api/webhooks/ses` | Public (SNS sig) | AWS SNS JSON | `{ received: true }` | `webhooks.controller.ts` |
| `GET /api/agent/runs`, `GET :runId`, `POST plan`, `POST :runId/{approve,reject}` | Auth / MEMBER+ | `{ prompt }` | `AgentRun[]` / `{ run }` | `agent.controller.ts` |
| `GET /api/dashboard/overview`, `GET /api/dashboard/search` | Authenticated | `?q=` | Overview metrics / search results | `dashboard.controller.ts` |
| `GET /api/usage/analytics` | Authenticated | — | Usage, AI cost & SES quota metrics | `usage.controller.ts` |
| `GET /api/audit-logs` | OWNER, ADMIN | — | `AuditLog[]` | `audit-logs.controller.ts` |
| `GET/POST/PATCH/DELETE /api/service-offerings/*` | Auth / MEMBER+ | Offering DTO | `ServiceOffering[]` | `service-offerings.controller.ts` |

*(Empty stub controllers with 0 routes: `organizations`, `users`, `imports`, `scraper`, `sending-accounts`, `campaign-recipients`, `email-delivery`, `email-events`, `automation`, `mailer`, `ai-writer`.)*

---

## 4. Prisma Schema Models & Enums (`packages/database/prisma/`)

- **31 Models:** `Organization`, `User`, `Membership`, `Lead`, `LeadContact`, `LeadNote`, `LeadActivity`, `LeadSource`, `LeadTag`, `LeadTagAssignment`, `SavedView`, `ScrapeJob`, `WebsiteAudit`, `AiAnalysis`, `ServiceOffering`, `EmailTemplate`, `EmailDraft`, `EmailLog`, `EmailMessage`, `EmailEvent`, `WebhookEvent`, `Campaign`, `CampaignRecipient`, `SendingAccount`, `SmtpAccount`, `Suppression`, `UnsubscribeToken`, `AutomationJob`, `UsageRecord`, `AuditLog`, `Template`, `ExportJob`, `Draft`, `AgentRun` (34 model definitions across 30 `.prisma` files).
- **23 Enums:** `UserRole`, `RecordStatus`, `JobStatus`, `ScrapeJobStatus`, `EmailStatus`, `AnalysisStatus`, `OpportunityPriority`, `DraftStatus`, `AgentRunStatus`, `CampaignStatus`, `RecipientStatus`, `CampaignLeadStatus`, `ExportStatus`, `MessageStatus`, `EmailEventType`, `SuppressionReason`, `ActivityType`, `LeadStatus`, `EmailValidationStatus`, `EmailSource`, `LeadSourceType`, `ContactType`, `VerificationStatus`.

---

## 5. Roles & Role-Based Home Matrix

One unified app with three logical roles derived from `GET /api/auth/me` (`memberships[0].role`: `OWNER | ADMIN -> ADMIN`, `MEMBER -> MANAGER`, `VIEWER -> VIEWER`), enforced via `useCan(permission)` (convenience only — backend enforces RBAC and every screen handles `403` cleanly):

| Screen / Feature | Admin (`OWNER`/`ADMIN`) | Manager (`MEMBER`) | Viewer (`VIEWER`) | Required Permission(s) |
|---|---|---|---|---|
| **Role-Based Home (`/`) & Analytics (`/analytics`, `/dashboard`)** | Full KPIs + Sending Health + LLM Cost vs Cap + Users count | Pipeline counts + Imports/Searches + Email health + Exports + Review queue | Read-only KPIs & funnel (no cost/admin cards) | `dashboard:read`, `usage:read` (Admin) |
| **Leads (`/leads`, `/leads/[id]`)** | Full CRUD, bulk status/delete, validate emails, manual override | Full CRUD, bulk status, validate emails, manual override | Read-only table & detail, **emails masked** (`a***@domain.com`), no export/mutations | `leads:read`, `leads:write`, `leads:delete`, `leads:email_unmasked` |
| **Imports (`/imports`) & Templates (`/templates`) & Area Search (`/search`)** | Create, edit, delete, upload, run searches | Create, edit, upload, run searches | Hidden / 403 | `imports:manage`, `templates:manage`, `search:run` |
| **Exports (`/exports` / `/templates`)** | Build, preview, create, download | Build, preview, create, download | Hidden / cannot export | `exports:manage` |
| **AI Audits (`/analysis`) & Draft Review (`/email-studio`) & Draft Settings (`/services`)** | Run audits, approve/edit/regenerate/reject, bulk approve, edit settings | Run audits, approve/edit/regenerate/reject, bulk approve, edit settings | Read-only audit/draft view (no mutations) | `audits:read`, `audits:run`, `drafts:review` |
| **Campaigns (`/campaigns`, `/campaigns/new`, `/campaigns/[id]`)** | Create, start, pause, resume, view detail & rates | Create, start, pause, resume, view detail & rates | Read-only list & metrics | `campaigns:read`, `campaigns:manage` |
| **Prompt Agent (`/agent`)** | Plan, approve, cancel/reject, view runs | Plan, approve, cancel/reject, view runs | Read-only run history | `agent:read`, `agent:run` |
| **Sending Domains (`/sending-accounts`) & Suppression List (`/suppressions`)** | Full manage (SPF/DKIM/DMARC recheck, add/remove suppressions) | Read-only or hidden | Hidden / 403 | `sending:manage`, `suppressions:manage` |
| **Admin: Users & Roles (`/settings/users`), Jobs (`/jobs`), Activity Log (`/activity`), API Keys & Settings (`/settings`)** | Full access (invite, role change, deactivate, API keys, audit logs, workspace settings) | Profile & own password only | Profile & own password only | `admin:users`, `admin:audit_logs`, `admin:api_keys`, `admin:jobs`, `workspace:settings` |
| **Public Website (`/public` or marketing routes, `/privacy`, `/terms`, `/cookies`, `/contact`, `/data-deletion`, `/unsubscribe`)** | Public (separate layout) | Public (separate layout) | Public (separate layout) | None (Public) |

---

## 6. Issues & Security Gaps Found During Discovery

1. **HIGH — Auth token exposed in login JSON body & no refresh-token rotation:** `POST /api/auth/login` sets HttpOnly `access_token` cookie AND returns `accessToken` in body; no `/api/auth/refresh` endpoint exists.
2. **HIGH — No explicit CSRF token endpoint:** Backend relies solely on `Origin` header allowlist (`assertAllowedOrigin`), which skips requests with missing `Origin`.
3. **HIGH — Cross-tenant leak in `GET /api/usage/analytics` & unauthenticated legacy `GET /api/suppressions/unsubscribe?email=&orgId=`** (documented in `docs/api-gaps.md` — backend untouched per task rule).
4. **HIGH — Multiple missing backend endpoints** required by F2–F8 (password reset, email verify, profile/change-password, users/roles CRUD, standalone area search, template edit/delete, single export status, campaign start/pause/resume, sending domains DNS check, jobs queue list, API keys, public contact/deletion bot-verified endpoints) — all documented in `docs/api-gaps.md`.
5. **HIGH — Legacy frontend screens have broken dark-on-light contrast, 404 endpoint mismatches (`/api/drafts`, `/api/campaigns/:id/start|pause`), raw `fetch()` calls bypassing centralized error handling, and `<div onClick>` non-semantic interactive elements.**
