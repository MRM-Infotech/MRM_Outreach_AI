# MRM Outreach AI Architecture

MRM Outreach AI is a low-cost, AI-assisted lead processing and cold email outreach platform.

## Architecture Highlights
- **Monorepo:** Turborepo + npm workspaces.
- **Backend:** Modular monolith in NestJS (`apps/api`).
- **Frontend:** Next.js 16 with App Router and shadcn/ui (`apps/web`).
- **Worker:** Python FastAPI micro-worker for Playwright browser automation and Gemini AI analysis (`apps/worker`).
- **Database:** PostgreSQL (Neon compatible) managed via multi-file Prisma schema in `@mrm/database`.
- **Queue:** Redis Streams for reliable, cross-language job consumption.
- **Email Delivery:** Amazon SES with bounce, complaint and suppression tracking.
