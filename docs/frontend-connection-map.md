# Frontend-to-Backend Connection Map — MRM_Outreach_AI

Last Updated: 2026-12-08

## 1. Service Communication Architecture

The Next.js frontend (`apps/web`) communicates **exclusively** with the NestJS backend API (`apps/api`, `NEXT_PUBLIC_API_URL`, default `http://localhost:3001/api`) via the single centralized Zod-validated client `apps/web/src/lib/api-client.ts` (`credentials: 'include'`).

The frontend **never** imports `@prisma/client`, **never** connects to Neon PostgreSQL directly, and **never** calls the Python worker (`apps/worker`, port 8001) directly.

```mermaid
flowchart LR
  Browser["Browser (apps/web · Next.js 16)"]
  API["NestJS Backend API (apps/api · :3001/api)"]
  Worker["Python FastAPI Worker (apps/worker · :8001)"]
  DB[("Neon PostgreSQL (Prisma)")]
  Redis[("Redis / BullMQ")]
  Ext["External APIs (Gemini, Amazon SES)"]

  Browser -- "ALLOWED: HTTPS/JSON + HttpOnly Cookies + X-CSRF-Token" --> API
  API -- "Prisma ORM (Tenant-Scoped)" --> DB
  API -- "Queues" --> Redis
  API -- "Internal Shared Secret" --> Worker
  API --> Ext
  Worker --> Ext

  Browser -. "BLOCKED: Never Direct" .-> Worker
  Browser -. "BLOCKED: Never Direct (@prisma/client forbidden)" .-> DB
```

---

## 2. Screen-to-Endpoint Mapping

| Screen / Route | Primary Component | HTTP Method & Path | Backend Controller (Live) or Gap ID | Prisma Models | Roles Allowed |
|---|---|---|---|---|---|
| **Auth Session** (global) | `AuthProvider` (`src/lib/auth-context.tsx`) | `GET /api/auth/me`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/csrf` | `AuthController` (`/me`, `/logout`); `GAP-SEC-01` (`/refresh`), `GAP-SEC-02` (`/csrf`), `GAP-F1-01` (`permissions`) | `User`, `Membership`, `Organization` | Authenticated |
| `/login` | `(auth)/login/page.tsx` | `POST /api/auth/login` | `AuthController.login` | `User`, `Membership`, `Organization` | Public |
| `/register` | `(auth)/register/page.tsx` | `POST /api/auth/register` | `AuthController.register` | `User`, `Membership`, `Organization` | Public |
| `/forgot-password` | `(auth)/forgot-password/page.tsx` | `POST /api/auth/forgot-password` | `GAP-F2-01` | `User`, `PasswordResetToken` | Public |
| `/reset-password` | `(auth)/reset-password/page.tsx` | `POST /api/auth/reset-password` | `GAP-F2-02` | `User`, `PasswordResetToken` | Public |
| `/verify-email` | `(auth)/verify-email/page.tsx` | `POST /api/auth/verify-email`, `POST /api/auth/resend-verification` | `GAP-F2-03` | `User`, `EmailVerificationToken` | Public |
| `/settings/profile` | `(dashboard)/settings/profile/page.tsx` | `PATCH /api/users/me`, `POST /api/users/me/change-password`, `POST /api/auth/logout` | `GAP-F2-04`, `AuthController.logout` | `User` | Admin, Manager, Viewer |
| `/settings/users` | `(dashboard)/settings/users/page.tsx` | `GET /api/users`, `POST /api/users/invite`, `PATCH /api/users/:id/role`, `PATCH /api/users/:id/deactivate` | `GAP-F2-05` | `User`, `Membership`, `WorkspaceInvite` | **Admin only** |
| `/` (Role-Based Home) | `(dashboard)/page.tsx` | `GET /api/leads?limit=100`, `GET /api/email-drafts`, `GET /api/exports`, `GET /api/imports`, `GET /api/search/runs`, `GET /api/usage/analytics` | `LeadsController`, `EmailDraftsController`, `ExportsController`, `UsageController`; `GAP-F3-02`, `GAP-F3-04` | `Lead`, `EmailLog`, `ExportJob`, `UsageRecord` | Admin, Manager, Viewer |
| `/leads` | `LeadsWorkspace.tsx` | `GET /api/leads`, `POST /api/leads/validate-emails`, `POST /api/leads/bulk/status`, `POST /api/leads/bulk/delete` | `LeadsController` (`GAP-F3-01` filters, `GAP-SEC-06` Viewer email masking) | `Lead`, `LeadContact`, `LeadActivity` | Read: All (Viewer masked); Write: Admin/Manager; Delete: Admin |
| `/leads/[id]` | `(dashboard)/leads/[id]/page.tsx` | `GET /api/leads/:id`, `PATCH /api/leads/:id`, `POST /api/leads/validate-emails`, `POST /api/ai-analysis/lead/:id` | `LeadsController`, `AiAnalysisController` (`GAP-F3-01`) | `Lead`, `WebsiteAudit`, `LeadSource` | Read: All; Override/Check: Admin/Manager |
| `/pipeline` | `(dashboard)/pipeline/page.tsx` | `GET /api/leads?limit=100`, `PATCH /api/leads/:id` | `LeadsController` | `Lead` | Read: All; Move: Admin/Manager |
| `/imports` & `/leads/import` | `ImportWizard.tsx` | `GET /api/templates`, `GET /api/imports`, `POST /api/leads/import/preview`, `POST /api/leads/import/commit`, `GET /api/imports/:id/rejected-report` | `LeadsController` (preview/commit), `TemplatesController`; `GAP-F3-02` (`/imports`, rejected report) | `Lead`, `LeadSource`, `Template` | Admin, Manager |
| `/templates` | `TemplateMapperStudio.tsx` | `GET /api/templates`, `POST /api/templates`, `PATCH /api/templates/:id`, `DELETE /api/templates/:id`, `POST /api/exports`, `GET /api/exports/:id/download` | `TemplatesController` (GET/POST), `ExportsController`; `GAP-F3-03` (PATCH/DELETE) | `Template`, `ExportJob` | Admin, Manager |
| `/search` | `(dashboard)/search/page.tsx` | `GET /api/search/runs`, `POST /api/search/runs` | `GAP-F3-04` | `ScrapeJob`, `Lead` | Admin, Manager |
| `/exports` | `(dashboard)/exports/page.tsx` | `GET /api/exports`, `POST /api/exports`, `GET /api/exports/:id/download`, `GET /api/templates`, `GET /api/leads` | `ExportsController` (`GAP-F4-01`, `GAP-F4-02`, `GAP-SEC-06`) | `ExportJob`, `Template`, `Lead` | Admin, Manager |
| `/analysis` & `/analysis/[id]` | `AnalysisHubView`, `analysis/[id]/page.tsx` | `GET /api/ai-analysis`, `GET /api/leads/:id`, `POST /api/ai-analysis/lead/:id` | `AiAnalysisController`, `LeadsController` | `Lead`, `WebsiteAudit`, `AiAnalysis` | Read: All; Run Fresh Audit: Admin/Manager |
| `/email-studio` & `/email-studio/[id]` | `EmailStudioWorkspace.tsx` | `GET /api/email-drafts`, `PATCH /api/email-drafts/:id`, `POST /api/email-drafts/:id/{approve,reject,regenerate}`, `POST /api/drafts/bulk-approve`, `GET/PUT /api/draft-settings` | `EmailDraftsController`; `GAP-F5-01` (bulk approve / blocked), `GAP-F5-02` (draft settings) | `EmailLog`, `Draft`, `Lead`, `WebsiteAudit` | Read: All; Review/Settings: Admin/Manager |
| `/campaigns`, `/campaigns/new`, `/campaigns/[id]` | `CampaignsWorkspace`, `campaigns/new`, `campaigns/[id]` | `GET /api/campaigns`, `POST /api/campaigns`, `GET /api/campaigns/:id`, `POST /api/campaigns/:id/{send,pause}` | `CampaignsController`; `GAP-F6-01` (pause/events/autoPauseReason), `GAP-SEC-05` | `Campaign`, `CampaignRecipient`, `EmailMessage`, `EmailEvent` | Read: All; Create/Start/Pause: Admin/Manager |
| `/sending-accounts` | `(dashboard)/sending-accounts/page.tsx` | `GET /api/sending-accounts`, `POST /api/sending-accounts/:id/recheck-dns` | `GAP-F6-02` | `SendingAccount` | **Admin only** |
| `/suppressions` | `SuppressionsManager.tsx` | `GET /api/suppressions`, `POST /api/suppressions`, `DELETE /api/suppressions/:id` | `SuppressionsController` | `Suppression` | **Admin only** |
| `/analytics` & `/dashboard` | `AnalyticsDashboard.tsx` | `GET /api/leads?limit=100`, `GET /api/campaigns`, `GET /api/usage/analytics` | `LeadsController`, `CampaignsController`, `UsageController` (`GAP-SEC-03`) | `Lead`, `Campaign`, `UsageRecord` | All (Usage strip Admin only) |
| `/agent` | `PromptAgentWorkspace.tsx` | `GET /api/agent/runs`, `POST /api/agent/plan`, `POST /api/agent/:runId/{approve,reject,clarify}`, `GET /api/exports/:id/download` | `AgentController`; `GAP-F7-01` (clarify) | `AgentRun`, `ExportJob` | Read: All; Plan/Approve: Admin/Manager |
| `/jobs` | `(dashboard)/jobs/page.tsx` | `GET /api/jobs` | `GAP-F7-02` | `AutomationJob`, `ScrapeJob`, `ExportJob` | **Admin only** |
| `/activity` | `(dashboard)/activity/page.tsx` | `GET /api/audit-logs` | `AuditLogsController` | `AuditLog` | **Admin only** |
| `/settings` & `/settings/organization` | `SettingsWorkspace.tsx` | `GET/PATCH /api/workspace`, `GET /api/usage/analytics`, `GET/POST /api/api-keys`, `DELETE /api/api-keys/:id` | `UsageController`; `GAP-F7-03` (api-keys), `GAP-F7-04` (workspace) | `Organization`, `UsageRecord`, `ApiKey` | **Admin only** |
| `/contact` | `app/contact/page.tsx` | `POST /api/public/contact` | `GAP-F8-01` | `ContactSubmission` | Public (bot-protected) |
| `/data-deletion` | `app/data-deletion/page.tsx` | `POST /api/public/data-deletion` | `GAP-F8-01` | `DataDeletionRequest` | Public (bot-protected) |
| `/unsubscribe` | `UnsubscribeClient.tsx` | `POST /api/public/unsubscribe` (explicit click only) | `PublicUnsubscribeController` (`GAP-SEC-04`, `GAP-SEC-08`, `GAP-F8-02`) | `UnsubscribeToken`, `Suppression` | Public |
| `/welcome`, `/how-it-works`, `/features`, `/compliance`, `/privacy`, `/terms`, `/cookies` | `PublicLayout` pages | None (static public content + env-backed `PUBLIC_BUSINESS_CONFIG`) | N/A | None | Public |
