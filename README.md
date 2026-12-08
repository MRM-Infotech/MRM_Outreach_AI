# MRM_Outreach_AI

AI-assisted B2B lead generation, 4-state email validation, website audit, and safe outreach platform.

## Architecture Overview

MRM_Outreach_AI is **one unified application** with a role-based workspace (`Admin`, `Manager`, `Viewer` — where `Admin` holds all permissions and grants access to other roles) built on three services:

| Service | Path | Stack | Local Address | Role |
|---|---|---|---|---|
| **Frontend** | `apps/web` | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 | `http://localhost:3000` | UI shell only; zero private secrets; sends `credentials: 'include'` |
| **Backend API** | `apps/api` | NestJS 11 (Express 5), TypeScript strict, Zod, Pino, Helmet, BullMQ, Prisma | `http://localhost:3001/api` | Owns auth, authorization, DB queries, queues, webhooks, SES, and unsubscribe |
| **Python Worker** | `apps/worker` | Python 3.11+, FastAPI, Uvicorn, `httpx`, `pydantic-settings` | `http://127.0.0.1:8001` | Private internal micro-worker (`X-Worker-Secret`); SSRF-safe fetcher + AI only; **no DB credentials** |
| **Shared Packages** | `packages/*` | `@mrm/shared` (types/Zod/fixtures, no Prisma client), `@mrm/database` (Prisma schema + migrations), `@mrm/validators`, `@mrm/config`, `@mrm/api-contracts` | Workspace | Shared contracts and schema definitions |

See [docs/](docs/) for detailed documentation:
- [docs/repo-audit.md](docs/repo-audit.md) — Baseline repository & security audit
- [docs/architecture/overview.md](docs/architecture/overview.md) — High-level architecture
- [docs/db-roles.sql](docs/db-roles.sql) — Least-privilege Neon PostgreSQL roles & setup instructions
- [CONTRIBUTING.md](CONTRIBUTING.md) — Branch strategy and conventional commit rules

---

## Local Setup (Windows PowerShell)

On Windows PowerShell where `npm.ps1` and `Activate.ps1` may be blocked by execution policy, invoke `npm.cmd`, `npx.cmd`, and the virtual environment Python interpreter directly.

### 1. Prerequisites
- Node.js 20+ (tested on Node 24)
- Python 3.11+ (`py` launcher)
- Docker Desktop (for local Postgres + Redis) or a Neon PostgreSQL + Upstash Redis URL

### 2. Configure Environment Variables

Copy `.env.example` to `.env` (never commit `.env`):

```powershell
Copy-Item .env.example .env
Copy-Item apps\worker\.env.example apps\worker\.env
```

Edit `.env` and fill in strong random 32+ character secrets for `JWT_SECRET`, `ENCRYPTION_KEY`, `UNSUBSCRIBE_HMAC_SECRET`, and `WORKER_SHARED_SECRET` (matching `apps\worker\.env`), plus `POSTGRES_PASSWORD`.

For the frontend (`apps\web\.env.local`):

```powershell
@"
NEXT_PUBLIC_API_URL="http://localhost:3001/api"
NEXT_PUBLIC_ENABLE_DEMO_FIXTURES="true"
"@ | Set-Content -Path apps\web\.env.local
```

### 3. Start Local Postgres & Redis (Optional if using Neon/Upstash)

```powershell
docker compose up -d
```

### 4. Install Dependencies & Generate Prisma Client

```powershell
npm.cmd install
npm.cmd run db:generate
npm.cmd run db:validate
```

Apply migrations (uses `DIRECT_URL`) and optionally seed local development demo data (refuses to run when `NODE_ENV=production`):

```powershell
npm.cmd run db:migrate
$env:ALLOW_DEMO_SEED = "true"
npm.cmd --workspace=apps/api run seed:demo
```

### 5. Set Up the Python Worker Virtual Environment

```powershell
py -m venv apps\worker\.venv
.\apps\worker\.venv\Scripts\python.exe -m pip install --upgrade pip
.\apps\worker\.venv\Scripts\python.exe -m pip install -r apps\worker\requirements.txt
```

### 6. Start All Three Services

**Terminal 1 — Frontend (`:3000`) & Backend API (`:3001/api`):**
```powershell
npm.cmd run dev
```

Or individually:
```powershell
npm.cmd run dev:api
npm.cmd run dev:web
```

**Terminal 2 — Python Worker (`127.0.0.1:8001`):**
```powershell
$env:PYTHONPATH = "apps\worker"
.\apps\worker\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir apps\worker --host 127.0.0.1 --port 8001 --reload
```

### 7. Verify Health Checks & Security Headers

```powershell
Invoke-WebRequest -Uri "http://localhost:3001/api/health" | Select-Object StatusCode, Content
Invoke-WebRequest -Uri "http://127.0.0.1:8001/health" | Select-Object StatusCode, Content
(Invoke-WebRequest -Uri "http://localhost:3000/").Headers
```

---

## Testing & Verification Commands (PowerShell)

```powershell
# Lint & Typecheck across workspaces
npm.cmd run lint
npm.cmd run typecheck

# Check NEXT_PUBLIC_* safety (fails if any secret-like name is exposed)
node apps\web\scripts\check-public-env.mjs

# Backend unit & security tests
npm.cmd --workspace=apps/api run test

# Frontend component tests & Playwright smoke tests
npm.cmd --workspace=apps/web run test
npm.cmd --workspace=apps/web run test:e2e

# Python worker unit & SSRF tests
.\apps\worker\.venv\Scripts\python.exe -m pytest apps\worker\tests -v
```
