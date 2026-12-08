# Backend & Schema API Gaps — MRM_Outreach_AI

Per the frontend task rules, **zero backend or worker files were modified**. Every missing endpoint, missing response field, or backend security flaw discovered while building the frontend is documented here. Affected frontend screens are built against these exact contracts and show a clear **"Not available yet on backend"** / graceful degraded state when the backend returns `404` or `501`.

---

## 1. Security & Auth Gaps (High / Critical Severity)

| ID | Severity | Area | Method & Path | Problem & Required Backend Change | Permission / Models |
|---|---|---|---|---|---|
| **GAP-SEC-01** | **High** | Auth Session | `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/refresh` | `login`/`register` return `accessToken` in JSON body (7d lifetime) alongside the HttpOnly cookie, and no `POST /api/auth/refresh` endpoint exists. **Required:** Remove `accessToken` from JSON body; issue short-lived (`15m`) access token + rotating DB-backed refresh token in `Secure; HttpOnly; SameSite` cookies; implement `POST /api/auth/refresh` returning `200 { ok: true }` (frontend ignores any body token and never touches `localStorage`). | Public / `User`, `Membership`, new `RefreshToken` |
| **GAP-SEC-02** | **High** | CSRF | `GET /api/auth/csrf` | Cross-origin cookie writes rely solely on `Origin` header checking (`assertAllowedOrigin` allows missing `Origin`). **Required:** Add `GET /api/auth/csrf` returning `{ csrfToken }` + setting a readable `csrf_token` cookie, and validate `X-CSRF-Token` header on every `POST`/`PUT`/`PATCH`/`DELETE`. Frontend API client already sends `X-CSRF-Token` when a CSRF token is provided. | Public / None |
| **GAP-SEC-03** | **Critical** | Tenant Isolation | `GET /api/usage/analytics` | `UsageService.getAnalytics` omits `organizationId` filter on `emailEvent`, `websiteAudit`, and `aiAnalysis` (leaks cross-tenant metrics). **Required:** Scope every query inside `withWorkspace(organizationId, ...)` and restrict to `OWNER`/`ADMIN`. | `OWNER`, `ADMIN` / `UsageRecord`, `EmailEvent`, `WebsiteAudit`, `AiAnalysis` |
| **GAP-SEC-04** | **Critical** | Unsubscribe | `GET /api/suppressions/unsubscribe` | Legacy `@Public()` endpoint accepts `?email=&orgId=` with no signed token, allowing unauthenticated cross-tenant suppression tampering. **Required:** Remove legacy route; use only signed token `POST /api/public/unsubscribe`. | Public (remove) / `Suppression`, `Lead`, `CampaignRecipient` |
| **GAP-SEC-05** | **High** | Credential Leak | `GET /api/campaigns/:id`, `DELETE /api/smtp-accounts/:id` | Returns `smtpAccount.passwordEncrypted` and `sendingAccount.credentialsEncrypted` in JSON response. **Required:** Explicit Prisma `select` excluding encrypted credential columns. | `OWNER`, `ADMIN`, `MEMBER` / `Campaign`, `SmtpAccount`, `SendingAccount` |
| **GAP-SEC-06** | **Medium** | RBAC / Viewer | `GET /api/leads`, `GET /api/leads/export`, `POST /api/exports`, `GET /api/smtp-accounts` | `VIEWER` can currently trigger CSV/XLSX exports, view SMTP accounts, and receive unmasked lead emails. **Required:** Deny `VIEWER` (`403`) on `/api/leads/export`, `/api/exports`, `/api/smtp-accounts`; mask `businessEmail` server-side for `VIEWER` on `GET /api/leads` and `GET /api/leads/:id`. | `OWNER`, `ADMIN`, `MEMBER` / `Lead`, `ExportJob`, `SmtpAccount` |
| **GAP-SEC-07** | **High** | SNS Webhooks | `POST /api/webhooks/ses` | Does not verify `TopicArn` against `SNS_TOPIC_ARN_ALLOWLIST`. **Required:** Enforce allowlist before auto-confirming or processing SNS events. | Public (AWS SNS) / `WebhookEvent`, `Suppression`, `Campaign` |

---

## 2. Missing Endpoints & Contract Gaps by Phase

| ID | Severity | Phase | Method & Path | Expected Request | Expected Response | Permission Needed | Prisma Models |
|---|---|---|---|---|---|---|---|
| **GAP-F1-01** | Medium | F1 | `GET /api/auth/me` *(field enhancement)* | — | Add explicit `permissions: string[]` array & normalized `workspaceRole: 'ADMIN' \| 'MANAGER' \| 'VIEWER'` so frontend does not map Prisma roles client-side. | Authenticated | `User`, `Membership`, `Organization` |
| **GAP-F2-01** | High | F2 | `POST /api/auth/forgot-password` | `{ email }` | `{ message }` (generic, no user enumeration) | Public (rate-limited) | `User`, new `PasswordResetToken` |
| **GAP-F2-02** | High | F2 | `POST /api/auth/reset-password` | `{ token, newPassword }` | `{ message }` (single-use expiring hashed token; revokes sessions) | Public (rate-limited) | `User`, `PasswordResetToken` |
| **GAP-F2-03** | Medium | F2 | `POST /api/auth/verify-email`, `POST /api/auth/resend-verification` | `{ token }` / `{ email }` | `{ verified: true }` / `{ message }` | Public (rate-limited) | `User`, new `EmailVerificationToken` |
| **GAP-F2-04** | Medium | F2 | `PATCH /api/users/me`, `POST /api/users/me/change-password` | `{ name }` / `{ currentPassword, newPassword }` | Updated `User` / `{ message }` | Authenticated | `User` |
| **GAP-F2-05** | High | F2 | `GET /api/users`, `POST /api/users/invite`, `PATCH /api/users/:id/role`, `PATCH /api/users/:id/deactivate` | `{ email, role }` / `{ role }` / `{ isActive: false }` | `{ users: MemberRecord[] }` / `InviteRecord` / updated member | `OWNER`, `ADMIN` | `User`, `Membership`, new `WorkspaceInvite` |
| **GAP-F3-01** | Medium | F3 | `GET /api/leads` *(query & fields)* | Add query params `emailStatus`, `websiteClass`, `source`, `importId`, `searchRunId`, `sortBy`, `sortDir` | Include `websiteClass`, `websiteChecks` (6 checks), `emailHistory` on detail | Authenticated | `Lead`, `WebsiteAudit` |
| **GAP-F3-02** | Medium | F3 | `POST /api/imports/upload`, `GET /api/imports`, `GET /api/imports/:id/rejected-report` | `multipart/form-data` `.csv`/`.xlsx` + mapping | `{ importId, status, totalRows, validRows, rejectedRows, previewRows }` / CSV blob | `OWNER`, `ADMIN`, `MEMBER` | `LeadSource`, `Lead` |
| **GAP-F3-03** | Medium | F3 | `PATCH /api/templates/:id`, `DELETE /api/templates/:id` | `{ name?, headers?, columnMapping?, unsupportedColumns? }` | `{ template }` / `{ deleted: true }` | `OWNER`, `ADMIN`, `MEMBER` | `Template` |
| **GAP-F3-04** | High | F3 | `POST /api/search/runs`, `GET /api/search/runs`, `GET /api/search/runs/:id` | `{ area, category, keyword?, excludeFunctionalWebsites }` | `{ run: SearchRun }` (status, progress, gridCoverage, foundCount) | `OWNER`, `ADMIN`, `MEMBER` | `ScrapeJob`, `Lead` |
| **GAP-F4-01** | Medium | F4 | `GET /api/exports/:exportId` | — | Single `ExportJob` status (`QUEUED`/`PROCESSING`/`COMPLETED`/`FAILED`, `rowCount`, `downloadExpiresAt`, `errorMessage`) for polling | `OWNER`, `ADMIN`, `MEMBER` | `ExportJob` |
| **GAP-F4-02** | Medium | F4 | `GET /api/exports/:exportId/download` *(auth fix)* | Authenticated cookie session (no token in URL query string!) | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` blob (`410 Gone` when expired) | `OWNER`, `ADMIN`, `MEMBER` | `ExportJob` |
| **GAP-F5-01** | High | F5 | `GET /api/drafts`, `POST /api/drafts/:id/approve`, `POST /api/drafts/bulk-approve` | `{ draftIds, sampledIds }` | Unify `Draft` (`v11-models.prisma`) and `EmailLog` (`/api/email-drafts`) + return `blockedReason` & `bulkApprovalSampleRule` | `OWNER`, `ADMIN`, `MEMBER` | `Draft`, `EmailLog`, `Lead`, `WebsiteAudit` |
| **GAP-F5-02** | Medium | F5 | `GET /api/draft-settings`, `PUT /api/draft-settings` | `{ tone, language, length, signature, offeredServiceIds }` | `DraftSettings` | `OWNER`, `ADMIN`, `MEMBER` | `Organization`, `ServiceOffering` |
| **GAP-F6-01** | High | F6 | `POST /api/campaigns/:id/start`, `POST /api/campaigns/:id/pause`, `POST /api/campaigns/:id/resume` | `{ confirmedRiskyLeadIds? }` | Updated `Campaign` (with `sentCount`, `deliveredCount`, `bouncedCount`, `complaintCount`, `unsubscribeCount`, `autoPauseReason`) | `OWNER`, `ADMIN`, `MEMBER` | `Campaign`, `CampaignRecipient`, `EmailMessage`, `EmailEvent` |
| **GAP-F6-02** | High | F6 | `GET /api/sending-accounts`, `POST /api/sending-accounts`, `POST /api/sending-accounts/:id/recheck-dns` | `{ domain, fromEmail, fromName }` | `SendingAccount[]` with `spfStatus`, `dkimStatus`, `dmarcStatus`, `warmupStage`, `dailyCap` | `OWNER`, `ADMIN` | `SendingAccount` |
| **GAP-F7-01** | Medium | F7 | `POST /api/agent/:runId/clarify` | `{ answer }` | Updated `AgentRun` | `OWNER`, `ADMIN`, `MEMBER` | `AgentRun` |
| **GAP-F7-02** | Medium | F7 | `GET /api/jobs` | Query: `status` (`queued`, `running`, `failed`, `dead`), `queue` | `{ jobs: JobSummary[], counts }` | `OWNER`, `ADMIN` | `AutomationJob`, `ScrapeJob`, `ExportJob` |
| **GAP-F7-03** | Medium | F7 | `GET /api/api-keys`, `POST /api/api-keys`, `DELETE /api/api-keys/:id` | `{ name, scopes }` | Masked list (`prefix`, `last4`, `createdAt`, `revokedAt`); full key returned ONCE on `POST` only | `OWNER`, `ADMIN` | new `ApiKey` |
| **GAP-F7-04** | Low | F7 | `GET /api/workspace`, `PATCH /api/workspace` | `{ name, timezone, dailySendCap, llmMonthlyCapUsd }` | `WorkspaceSettings` | `OWNER`, `ADMIN` | `Organization` |
| **GAP-F8-01** | High | F8 | `POST /api/public/contact`, `POST /api/public/data-deletion` | `{ name, email, message/reason, captchaToken }` | `{ received: true, referenceId }` (server verifies Turnstile/hCaptcha + rate limit) | Public (rate-limited + CAPTCHA) | new `ContactSubmission`, `DataDeletionRequest` |
| **GAP-F8-02** | Medium | F8 | `GET /api/public/unsubscribe/verify?token=...` | Query `token` (non-mutating preview) | `{ valid: true, maskedEmail }` before user clicks confirm -> `POST /api/public/unsubscribe` | Public | `UnsubscribeToken`, `Suppression` |

---

## 3. Schema Differences Observed vs. Frontend Requirements

1. **`Lead` model (`lead.prisma`):** Stores `website` (nullable URL string) rather than a dedicated `websiteClass` enum (`NO_WEBSITE | SOCIAL_ONLY | BROKEN | OUTDATED | FUNCTIONAL`). Frontend derives `websiteClass` null-safely from `website`, `facebookUrl`, and `websiteAudits` until the backend adds the column.
2. **`Campaign` model (`campaign.prisma`):** Uses `status: CampaignStatus` (`RUNNING`, not `ACTIVE`) and `dailyLimit` (not `dailyCap`), and does not store pre-aggregated `sentCount`/`bouncedCount`/`complaintCount`/`autoPauseReason` columns. Frontend parses both current and planned fields null-safely.
3. **Draft models:** Schema contains three separate models (`EmailDraft`, `EmailLog`, `Draft`). Frontend maps `EmailLog` (`/api/email-drafts`) as the live backend queue while flagging the split with `Draft` (`GAP-F5-01`).
