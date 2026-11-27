# Redis Streams Configuration

MRM Outreach AI uses **Redis Streams** as the cross-language asynchronous job queue between the NestJS backend (`apps/api`) and the Python worker (`apps/worker`).

### Stream Channels:
- `outreach:website-audit` — Dispatched when a lead website requires audit.
- `outreach:ai-analysis` — Dispatched when qualified lead needs Gemini personalization.
- `outreach:data-processing` — General background processing tasks.
- `outreach:results` — Returned results from the Python worker.
- `outreach:dead-letter` — Unrecoverable jobs for manual inspection.

### Local Development:
Run Redis using Docker:
```bash
docker compose up -d redis
```
Or connect to an external managed Redis instance via `REDIS_URL` in `.env`.
