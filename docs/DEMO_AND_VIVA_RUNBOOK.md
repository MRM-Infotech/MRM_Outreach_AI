# MRM Outreach AI (v1.1) — Live Demo & Viva Defense Runbook

## Part 1: 5-Minute Live Presentation Script

1. **System Health & Architecture Proof (30 sec)**
   - Open `http://localhost:3001/readyz` and point out live connectivity across **Neon PostgreSQL**, **Redis (BullMQ)**, and the **Private Python Worker (:8001)**.
   - Explain the decoupled architecture: Next.js frontend (`apps/web`), NestJS API + Planner (`apps/api`), Redis/BullMQ async workers (`v11.workers.ts`), Python FastAPI scraping/audit worker (`apps/worker`), and Amazon SES + SNS webhooks.

2. **Template-Preserving XLSX Export & Formula-Injection Safety (90 sec)**
   - Open `/templates`, upload a sample `.csv`/`.xlsx` (or show the seeded `Dhanmondi Restaurant Outreach` template).
   - Highlight the amber **Blank** badge on `Owner Favorite Dish` (unsupported custom columns are flagged and never hallucinated).
   - Enable **No-website businesses only** or click **Generate XLSX**, download the file, and open it in Excel/LibreOffice:
     - Show exact header order preserved.
     - Show `=SUM(1,2) Security Test Cafe` safely neutralized with a leading apostrophe (no formula execution).
     - Show the `Sources & Metadata` and `Unsupported Columns` tabs.

3. **Bounded Prompt Agent & Safety Gate (90 sec)**
   - Open `/agent` and click the **Dhanmondi restaurants** starter prompt -> click **Generate Plan Preview**.
   - Show the structured plan card: **Location**, **Filters**, **Estimated Leads**, **Estimated Cost**, and the **6-tool allowlist** (`AWAITING_APPROVAL` — nothing runs yet).
   - Click the **Test safety gate (Blocked send)** prompt -> show `NEEDS_CLARIFICATION` refusing unattended email sending.
   - Click **Approve & Execute Plan** on the valid plan and show BullMQ completing the job asynchronously.

4. **Four-State Email Analysis, Suppression & Evaluation Metrics (90 sec)**
   - Show the seeded leads spanning `VALID`, `INVALID`, `RISKY` (with `founder@gmial.com` -> suggested `founder@gmail.com` without silent mutation), `UNKNOWN`, and `null` email (exportable but blocked from campaigns).
   - Open [EVALUATION_RESULTS.md](./EVALUATION_RESULTS.md) (`docs/EVALUATION_RESULTS.md`) and highlight the measured numbers: 10,000-row XLSX speed (`671 ms`, < 30s), 500-email 4x4 confusion matrix (`100%` syntax/MX catch rate), 30-prompt agent/injection test (`0` disallowed tools, `4/4` sends & `4/4` injections blocked), and mocked-SES idempotency load test.

---

## Part 2: Viva Defense Q&A Sheet

**Q1: Why is your prompt agent "bounded" instead of fully autonomous?**
A: Open-ended agents can hallucinate tools, exceed API budgets, or trigger unintended outreach. Our agent is constrained to exactly 6 allowlisted tools (`search_places`, `read_excel`, `enrich_leads`, `validate_emails`, `export_excel`, `draft_emails`), validated by Zod schemas, and requires explicit human approval (`AWAITING_APPROVAL` -> `APPROVED` with non-null `approvedAt`) before BullMQ executes any step.

**Q2: How do you stop prompt injection from malicious text scraped off a business website?**
A: Untrusted user prompts and scraped page text are isolated from system instructions (`systemInstruction` vs `UNTRUSTED_USER_REQUEST`), tool outputs are strictly schema-validated against the 6-tool enum, and `executeFixedTool` uses a TypeScript `never` exhaustiveness guard that rejects any tool outside the allowlist.

**Q3: Why use four email states (`VALID`, `INVALID`, `RISKY`, `UNKNOWN`) instead of just Valid/Invalid?**
A: Email verification is probabilistic. Separating `RISKY` (catch-all, disposable, role-based, typo) and `UNKNOWN` (DNS timeout/blocked check) prevents treating uncertain checks as confirmed failures or confirmed deliverables. `INVALID` is strictly blocked, `RISKY` requires explicit user confirmation, and `UNKNOWN` follows workspace policy.

**Q4: Why didn't you implement in-house SMTP mailbox probing?**
A: Running SMTP `RCPT TO` probing from the same infrastructure used for Amazon SES damages sender IP reputation and risks SES suspension. We use syntax + DNS MX/A + disposable/role/typo checks, plus optional third-party verification APIs, and feed SES hard-bounce webhooks back into `INVALID` + `suppressions`.

**Q5: How do you prevent spreadsheet formula injection in XLSX exports?**
A: Every cell value is passed through `sanitizeSpreadsheetCell()` before writing to ExcelJS. Any string starting with `=`, `+`, `-`, `@`, tab, or carriage return is prefixed with a single quote (`'`), neutralizing formulas in both Excel and LibreOffice.

**Q6: How is multi-tenant isolation enforced so Tenant A cannot access Tenant B's leads?**
A: Defense-in-depth across three layers: (1) JWT + server-side `Membership` verification derives `organizationId` on the server (never trusting client input), (2) composite foreign keys `[leadId, organizationId]` prevent cross-tenant linking, and (3) PostgreSQL Row-Level Security (`FORCE ROW LEVEL SECURITY`) with transaction-local `set_config('app.current_workspace_id', ..., true)` under a least-privilege non-owner database role.

**Q7: How do you prevent SSRF when the Python worker scrapes user-submitted URLs?**
A: Before making any HTTP call, `assert_safe_public_url()` allows only `http`/`https`, resolves DNS records, blocks private/loopback/link-local/cloud-metadata IP ranges, disables automatic redirects (`follow_redirects=False`), enforces a 10-second timeout, and caps response reads at 2 MB.

**Q8: Why did you remove the `REPLIED` campaign status and add a minimum sample size to auto-pause?**
A: Per Proposal v1.1 Section 11, `REPLIED` should not exist without an implemented monitored Reply-To mailbox, and auto-pause requires a minimum sample size (default 50 sent emails) so a single early bounce (1 of 2 = 50%) does not falsely halt a campaign.

**Q9: Why does `WebsiteAudit` store `cleanedContentSummary` instead of raw HTML?**
A: Storing raw HTML increases storage bloat, XSS/re-rendering risks, and copyright/compliance exposure. Storing a cleaned text summary plus evidence-linked findings keeps audits verifiable and safe.

**Q10: How do you guarantee duplicate emails are never sent during worker retries?**
A: Every campaign dispatch claims a unique idempotency key in a database transaction before calling Amazon SES, webhook events enforce unique provider message/event constraints, and BullMQ uses deterministic `jobId` values so retries do not double-send.
