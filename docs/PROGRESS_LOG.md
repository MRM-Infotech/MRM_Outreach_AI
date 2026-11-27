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

## Next Steps
- **Phase 2:** Multi-File Prisma Database Foundation (`schema.prisma` modular models & enums).
- **Phase 3:** Core CRM Module Implementation (Companies, Contacts & Leads in NestJS + shadcn/ui).
- **Phase 4:** CSV Ingestion Engine & Deduplication.
- **Phase 5:** AI Worker & Cold Outreach Engine.
