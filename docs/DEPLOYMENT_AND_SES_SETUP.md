# Production Deployment & Amazon SES Setup Guide

## 1. Neon PostgreSQL (Database)
1. Create a production project in Neon PostgreSQL.
2. Copy the **Direct** connection string (`DIRECT_URL`) for migrations.
3. Run the RLS migrations (`npx prisma migrate deploy --schema=packages/database/prisma`) once to apply schema policies and create/configure the runtime database role.
4. Build the **Pooled** connection string (`DATABASE_URL`) using the least-privilege non-owner application role so PostgreSQL Row-Level Security (RLS) is actively enforced at runtime.

## 2. Backend, Worker & Redis (Render Blueprint)
1. In Render, select **New + -> Blueprint** and connect your GitHub repository (`MRM_Outreach_AI`).
2. Render reads `render.yaml` at the repository root and provisions `mrm-outreach-redis`, `mrm-outreach-worker` (private, built via `./infrastructure/docker/worker.Dockerfile`), and `mrm-outreach-api` (public, built via `./infrastructure/docker/api.Dockerfile`).
3. Fill in all `sync: false` secrets in the Render dashboard.
   - Use the **exact same** `INTERNAL_WORKER_SECRET` on both `mrm-outreach-api` and `mrm-outreach-worker`.
4. Confirm `https://<your-render-api>/healthz` and `https://<your-render-api>/readyz` return `200 OK` (with `/readyz` reporting `database: "ok"`, `redis: "ok"`, and `worker: "ok"`).

## 3. Frontend (Vercel)
1. Import `MRM_Outreach_AI` in Vercel and set **Root Directory** to `apps/web` (where `vercel.json` is located).
2. Add one environment variable:
   - `NEXT_PUBLIC_API_URL=https://<your-render-api>/api`
3. Deploy and copy your live Vercel domain (e.g., `https://mrm-outreach-ai.vercel.app`).
4. Paste that exact Vercel URL into `CORS_ORIGINS` on `mrm-outreach-api` in Render and redeploy.

## 4. Amazon SES Dedicated Subdomain & DNS Records
Use a dedicated sending subdomain (e.g., `mail.mrminfotech.com`) to protect your root domain reputation:

| Record Type | Host / Name | Purpose | Value |
|---|---|---|---|
| **CNAME** (x3) | `<token>._domainkey.mail.mrminfotech.com` | **DKIM** signing | Provided by AWS SES Easy DKIM |
| **MX** | `bounce.mail.mrminfotech.com` | Custom MAIL FROM | `10 feedback-smtp.<region>.amazonses.com` |
| **TXT** | `bounce.mail.mrminfotech.com` | **SPF** | `v=spf1 include:amazonses.com ~all` |
| **TXT** | `_dmarc.mail.mrminfotech.com` | **DMARC** | `v=DMARC1; p=quarantine; rua=mailto:dmarc@mrminfotech.com; adkim=s; aspf=r;` |

### Moving Out of SES Sandbox & Connecting SNS Webhooks
1. In AWS SES Console -> **Account Dashboard**, submit **Request Production Access** explaining your human-reviewed B2B outreach workflow, unsubscribe links, suppression list, and warm-up daily caps.
2. Create an **Amazon SNS Topic** (e.g., `mrm-ses-events`).
3. In SES -> Verified Identity -> **Notifications**, map **Bounces** and **Complaints** to `mrm-ses-events`.
4. In SNS -> **Create Subscription**:
   - Protocol: `HTTPS`
   - Endpoint: `https://<your-render-api>/api/webhooks/ses`
   - Confirm the subscription so bounces automatically update lead status and add addresses to `suppressions`.

## 5. Final Live Verification
1. Verify API readiness: `GET https://<your-render-api>/readyz` -> `{ "status": "ready", "checks": { "database": "ok", "redis": "ok", "worker": "ok" } }`.
2. Run the backend security verification suite (`npm --workspace=apps/api test`) and v1.1 acceptance suite (`cd apps/api && npm run eval:v11`).
