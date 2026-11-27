# MRM Outreach AI — Progress & Architecture Log

## Repository Dual-Push Status
- **Repository 1 (Personal):** `https://github.com/muhiburmahin/MRM_Outreach_AI.git`
- **Repository 2 (Organization):** `https://github.com/MRM-Infotech/MRM_Outreach_AI.git`
- **Dual-Push Configured:** Verified. Single `git push origin main` pushes simultaneously to both remotes.

---

## Phase 0: Git Safety, .gitignore & Dual-Repo Setup
- **Completed At:** 2026-11-27
- **Actions:**
  - Added `twenty/` and `../twenty/` to root `.gitignore` to guarantee local reference code is never accidentally committed or tracked.
  - Verified remote dual-push configuration via `git remote -v`.
  - Created progress tracking documentation.

---

## Phase 1: Targeted Reference Research on Twenty CRM
- **Completed At:** 2026-11-27
- **Target Areas Inspected:**
  1. `LICENSE`: Identified AGPLv3 (server/apps) vs MIT (twenty-ui, sdk). Strict architectural insulation maintained—no verbatim copy-pasting, reference only.
  2. `company` & `person` Modules: Examined domain-based normalization (`normalizeDomain`) and hierarchical Company ↔ Contact relations.
  3. `contact-creation-manager`: Examined duplicate detection algorithms using domain matching, handle grouping, and uniqueness aggregation.
  4. `blocklist`: Examined `isEmailBlocklisted` utility for domain wildcard matching (`@domain.com`) and exact address suppression.
  5. `twenty-emails`: Examined modular React-Email component patterns (`BaseEmail`, `CallToAction`, `HighlightedContainer`).

---

## Phase 2: Multi-File Prisma Database Foundation
- **Completed At:** 2026-11-27
- **Architecture & Implementation Details:**
  - **Single Source of Truth:** `packages/database/prisma/` houses the modular multi-file Prisma schema with `prismaSchemaFolder` preview feature enabled.
  - **Modular Schema Organization:**
    - `schema.prisma`: Client generator (`prisma-client-js`) and PostgreSQL datasource.
    - `enums/`: `lead-enums.prisma`, `email-enums.prisma`, `ai-enums.prisma`, `common-enums.prisma`.
    - `models/`: `lead.prisma`, `lead-contact.prisma`, `organization.prisma`, `user.prisma`, `membership.prisma`, `sending-account.prisma`, `campaign.prisma`, `email-draft.prisma`, `email-message.prisma`, `email-event.prisma`, `email-template.prisma`, `suppression.prisma`, `website-audit.prisma`, `ai-analysis.prisma`, `audit-log.prisma`, `usage-record.prisma`, `automation-job.prisma`.
  - **Lead Model (7-Column CSV Mapping + Deduplication):**
    - Directly supports: `businessName` (organization), `businessEmail` (email), `website` (website), `facebookUrl` (facebookUrl), `businessPhone` (phone), `businessCategory` (category), `location` / `city` / `state` / `country` (location).
    - Normalized fields: `normalizedEmail`, `normalizedDomain`, `normalizedBusinessName`.
    - Indexed for high-speed $O(1)$ duplicate lookups: `[organizationId, normalizedDomain]`, `[organizationId, normalizedEmail]`, `[organizationId, normalizedBusinessName]`.
  - **Sharing & Verification:**
    - Formatted and generated via `npx prisma format` & `npx prisma generate` in `@mrm/database`.
    - Full typecheck passed cleanly in `apps/api` via `@prisma/client` and `PrismaService`.

---

## Next Steps
- **Phase 3:** Core CRM Module Implementation (Companies, Contacts & Leads in NestJS + shadcn/ui Data Table).
- **Phase 4:** CSV Ingestion Engine & Deduplication Pipeline.
- **Phase 5:** AI Worker & Cold Outreach Engine.
