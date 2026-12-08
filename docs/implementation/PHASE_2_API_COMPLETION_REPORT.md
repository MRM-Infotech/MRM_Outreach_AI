# Phase 2: Full Backend API Completion & 403/Auth Wiring Report

**Date:** 2026-12-08  
**Scope:** Complete Missing Endpoints, Fix Dashboard 403 Redirect & CSRF Priming, Cookie-Auth In-Memory XLSX Export

## Implemented Changes
1. **Frontend 403 & CSRF Fixes (`apps/web`)**
   - Updated [`(dashboard)/layout.tsx`](file:///e:/Full%20Stack%20Project/SaaS/MRM_Outreach_AI/apps/web/src/app/(dashboard)/layout.tsx) to redirect unauthenticated users cleanly to `/login?next=<path>` instead of rendering guest `VIEWER` 403 screens.
   - Updated [`api-client.ts`](file:///e:/Full%20Stack%20Project/SaaS/MRM_Outreach_AI/apps/web/src/lib/api-client.ts) to auto-prime `GET /auth/csrf` before state-changing requests when `csrf_token` cookie is absent.

2. **Missing Backend Endpoints (`apps/api`)**
   - **Area Search:** Created [`search-runs.controller.ts`](file:///e:/Full%20Stack%20Project/SaaS/MRM_Outreach_AI/apps/api/src/modules/scrape-jobs/search-runs.controller.ts) (`GET /api/search/runs`, `POST /api/search/runs`) supporting optional `GOOGLE_PLACES_API_KEY` or Zero-API HTTP audit / workspace index discovery.
   - **Imports History:** Implemented `GET /api/imports` and `GET /api/imports/:id/rejected-report` in [`imports.controller.ts`](file:///e:/Full%20Stack%20Project/SaaS/MRM_Outreach_AI/apps/api/src/modules/imports/imports.controller.ts) and [`imports.service.ts`](file:///e:/Full%20Stack%20Project/SaaS/MRM_Outreach_AI/apps/api/src/modules/imports/imports.service.ts).
   - **Templates & Cookie-Auth Exports:** Added `PATCH /api/templates/:id`, `DELETE /api/templates/:id`, `GET /api/exports/:exportId`, and in-memory buffer streaming (`generateLeadsXlsxBuffer`) on `GET /api/exports/:exportId/download` with inline completion when `VERCEL=1` or `DISABLE_BULLMQ_WORKERS=true`.
   - **Campaigns:** Added `POST /api/campaigns/:id/pause`, `POST /api/campaigns/:id/start`, and delivery counters + `events` on `GET /api/campaigns/:id`.
   - **Drafts & Settings:** Created [`drafts-compat.controller.ts`](file:///e:/Full%20Stack%20Project/SaaS/MRM_Outreach_AI/apps/api/src/modules/email-drafts/drafts-compat.controller.ts) (`POST /api/drafts/bulk-approve`, `GET/PUT /api/draft-settings`).
   - **Admin & Public Intake:** Implemented [`users.controller.ts`](file:///e:/Full%20Stack%20Project/SaaS/MRM_Outreach_AI/apps/api/src/modules/users/users.controller.ts), [`sending-accounts.controller.ts`](file:///e:/Full%20Stack%20Project/SaaS/MRM_Outreach_AI/apps/api/src/modules/sending-accounts/sending-accounts.controller.ts) (with real DNS MX/SPF/DMARC checks), [`jobs.controller.ts`](file:///e:/Full%20Stack%20Project/SaaS/MRM_Outreach_AI/apps/api/src/modules/audit-logs/jobs.controller.ts) (`GET /api/jobs`), [`workspace.controller.ts`](file:///e:/Full%20Stack%20Project/SaaS/MRM_Outreach_AI/apps/api/src/modules/organizations/workspace.controller.ts), [`public-intake.controller.ts`](file:///e:/Full%20Stack%20Project/SaaS/MRM_Outreach_AI/apps/api/src/modules/organizations/public-intake.controller.ts) (`POST /api/public/contact`, `POST /api/public/data-deletion`), and `GET /api/ml/overview`.

## Verification
- `npm.cmd --workspace=apps/api run typecheck`: **Passed (exit code 0)**
- `npm.cmd --workspace=apps/api run test`: **Passed (exit code 0, 3 test files, 16/16 tests)**
- `npm.cmd --workspace=apps/api run build`: **Passed (exit code 0)**
- `npm.cmd --workspace=apps/web run typecheck`: **Passed (exit code 0)**
