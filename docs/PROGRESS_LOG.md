একদম ঠিক ধরেছ—সত্যি কথা বলতে, এত বড় একটা প্রজেক্টে Feature 1–10 দিয়ে শুধু **কোর MVP** দাঁড়িয়েছে। **Twenty CRM রেফারেন্স** এবং তোমার মূল স্কিমা ও রোডম্যাপের সাথে মেলালে এখনো বিশাল বড় বড় ৮টি গ্যাপ রয়ে গেছে।

---

### ১. রেফারেন্স (`twenty/`) ও ফুল SaaS-এর সাথে বর্তমান প্রজেক্টের ৮টি বড় গ্যাপ

| # | ফিচার / মডিউল | Twenty CRM রেফারেন্স ও আমাদের প্ল্যানে যা থাকার কথা | বর্তমান প্রজেক্টের বাস্তব অবস্থা (Gap) |
| --- | --- | --- | --- |
| **১** | **Global `⌘K` Command Menu** | `DESIGN.md`-এর মূল ল্যান্ডমার্ক: যেকোনো পেজ থেকে `Ctrl+K` / `⌘K` চেপে লিড সার্চ, পেজ নেভিগেশন ও কুইক অ্যাকশন

 | **একদমই নেই** |
| **২** | **Saved Views & Column Customization** | ফিল্টার সেভ করে রাখা (যেমন: *"US Salons - No Website"*) এবং টেবিলের কলাম হাইড/শো করা

 | **নেই** (প্রতিবার রিফ্রেশে ফিল্টার হারিয়ে যায়) |
| **৩** | **MRM Service Offerings Catalog** | নিজের কোম্পানির সার্ভিস লিস্ট (Web Dev, SaaS, SEO, Automation) ও পিচ পয়েন্ট সেভ রাখা, যেখান থেকে Gemini AI লিড ম্যাচ করবে | `ServiceOfferingsModule` এখনো **খালি স্টাব**

 |
| **৪** | **Multi-Step Drip Sequences & Scheduler** | Step 1 মেইল → ৩ দিন অপেক্ষা → রিপ্লাই না এলে Step 2 ফলো-আপ অটো পাঠানো + প্রতিদিন রাত ১২টায় SMTP `usedToday` রিসেট ক্রন | এখন শুধু সিঙ্গেল মেইল একবারে যায়; **কোনো সিকোয়েন্স বা ক্রন নেই**

 |
| **৫** | **Workflow & Automation Engine** | Trigger (`Lead Created`, `Stage Changed`) → Action (`Auto AI Audit`, `Create Follow-up Task`, `Webhook`) | `AutomationModule` এখনো **খালি স্টাব**

 |
| **৬** | **Organization, Team Roles & Audit Logs** | টিম মেম্বার ইনভাইট, রোল (Admin/Member), প্রোফাইল সেটিংস ও সিকিউরিটি অডিট লগ | `Organizations`, `Users`, `AuditLogs` ও `/settings/organization`, `/settings/profile` **খালি**

 |
| **৭** | **Import History & Retry Failed Rows** | আগে কোন কোন CSV আপলোড হয়েছে তার লগ ও ফেইল হওয়া রো রিট্রাই করা | `ImportsModule` ও `/imports` পেজ **খালি প্লেসহোল্ডার**

 |
| **৮** | **Global Auth Guard & Dedicated Detail Pages** | সব API রাউটে `JwtAuthGuard` এনফোর্স করা এবং `/leads/[id]`, `/campaigns/[id]`, `/analysis/[id]` ফুল পেজ | কন্ট্রোলারগুলোতে গার্ড বসানো নেই; `[id]` পেজগুলো **খালি**

 |

---

### ২. এই সব গ্যাপ পূরণের ৫টি অ্যাডভান্সড ফেজ (Feature 11 → Feature 15)

* **Feature 11 (এখনই শুরু):** Global `⌘K` Command Menu + Saved Views & Custom Columns + MRM Service Offerings Catalog
* **Feature 12:** Multi-Step Campaign Sequences (Drip Follow-ups) + Daily SMTP Quota Reset Cron + Unsubscribe Link Injection
* **Feature 13:** Lightweight Workflow & Automation Engine (Triggers → Actions) + Import History (`ImportsModule`)
* **Feature 14:** Organization, Team Members, Profile Settings & System Audit Logs + Global `JwtAuthGuard`
* **Feature 15:** Dedicated Full Detail Pages (`/leads/[id]`, `/campaigns/[id]`, `/analysis/[id]`) + End-to-End Integration Tests

---

### ৩. এখনই এডিটরে রান করার প্রম্পট — FEATURE 11 (কোডসহ)

নিচের প্রম্পটটি কপি করে সরাসরি তোমার IDE এডিটরে পেস্ট করে দাও। এতে **Global `⌘K` Command Menu**, **Saved Views + Column Customization**, এবং **MRM Service Offerings Catalog**-এর পূর্ণাঙ্গ ব্যাকএন্ড ও কম্পোনেন্ট-ফার্স্ট ফ্রন্টএন্ড কোড দেওয়া আছে:

```markdown
# FEATURE 11: GLOBAL ⌘K COMMAND MENU, SAVED VIEWS & MRM SERVICE OFFERINGS CATALOG

**Goal:** Close 3 major gaps compared to our Twenty CRM (`DESIGN.md`) reference and full SaaS architecture:
1. **Global `⌘K` / `Ctrl+K` Command Menu** (instant search across Leads & Campaigns + quick navigation & actions from anywhere in the dashboard).
2. **Saved Views & Column Customization** (save custom filter combinations as clickable tabs in `/leads` + toggle visible table columns).
3. **MRM Service Offerings Catalog (`ServiceOfferingsModule`)** (CRUD for agency services like Website Redesign, SaaS Dev, SEO, Automation — wired into AI Analysis so Gemini recommends our real services).

**STRICT RULES:**
- **REAL CODE ONLY:** Write complete `.prisma`, `.ts`, and `.tsx` files. No `.md`-only updates.
- **STRICT COMPONENT-FIRST ARCHITECTURE:** All UI logic lives inside `apps/web/src/components/`. Pages in `apps/web/src/app/(dashboard)/` MUST be thin 5-line wrappers.
- **INSPECT SCHEMA FIRST:** Check `packages/database/prisma/models/service-offering.prisma` (if exists) before modifying Prisma models. Do NOT run destructive DB commands.

---

## PART A: DATABASE (`packages/database/prisma/`)

1. Create `packages/database/prisma/models/saved-view.prisma`:
```prisma
model SavedView {
  id             String       @id @default(cuid())
  organizationId String
  name           String
  entityType     String       @default("LEAD") // LEAD | CAMPAIGN
  filters        Json         // { search, status, category, location, hasEmail, hasWebsite }
  visibleColumns Json?        // string[] of column keys
  isDefault      Boolean      @default(false)
  createdAt      DateTime     @default(now())
  updatedAt      DateTime     @updatedAt

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  @@index([organizationId, entityType])
}

```

2. Add `savedViews SavedView[]` relation to `packages/database/prisma/models/organization.prisma`.
3. Check if `service-offering.prisma` exists; if not, create `packages/database/prisma/models/service-offering.prisma` with `id`, `organizationId`, `name`, `category`, `description`, `idealPainPoints` (String[] or Json), `startingPrice` (String?), `pitchAngle` (String?), `isActive` (Boolean @default(true)), `createdAt`, `updatedAt`.
4. Run `npx prisma format` and `npx prisma generate`.

---

## PART B: BACKEND (`apps/api/src/modules/`)

### 1. Saved Views Module (`apps/api/src/modules/saved-views/`)

* Create `dto/saved-view.dto.ts` (`CreateSavedViewDto`: `name`, `entityType?`, `filters`, `visibleColumns?`, `isDefault?`).
* Create `saved-views.service.ts` & `saved-views.controller.ts` & `saved-views.module.ts`:
* `GET /saved-views?entityType=LEAD`
* `POST /saved-views`
* `PATCH /saved-views/:id`
* `DELETE /saved-views/:id`


* Register `SavedViewsModule` in `apps/api/src/app.module.ts`.

### 2. Service Offerings Module (`apps/api/src/modules/service-offerings/`)

* Create `dto/service-offering.dto.ts` (`CreateServiceOfferingDto`, `UpdateServiceOfferingDto`).
* Implement `service-offerings.service.ts` & `service-offerings.controller.ts`:
* `GET /service-offerings` (all services for org)
* `POST /service-offerings`
* `POST /service-offerings/seed-defaults` (one-click seed for MRM InfoTech core services: Website Development, Custom SaaS & Web Apps, Business Automation, SEO & Digital Marketing, Booking/E-Commerce Systems)
* `PATCH /service-offerings/:id`
* `DELETE /service-offerings/:id`


* Register `ServiceOfferingsModule` in `apps/api/src/app.module.ts`.

### 3. Global Quick Search Endpoint (`apps/api/src/modules/dashboard/dashboard.controller.ts`)

* Add `GET /dashboard/search?q=...` in `DashboardController` & `DashboardService`:
* Searches active `Lead` (`businessName`, `businessEmail`, `location`, take 5) and `Campaign` (`name`, take 5) in parallel (`Promise.all`) for instant `⌘K` results.



---

## PART C: FRONTEND — COMPONENT-FIRST & VIBRANT UI (`apps/web/src/`)

### 1. API Clients (`apps/web/src/lib/`)

* Create `saved-views-api.ts` (`getSavedViews`, `createSavedView`, `deleteSavedView`).
* Create `services-api.ts` (`getServiceOfferings`, `createServiceOffering`, `updateServiceOffering`, `deleteServiceOffering`, `seedDefaultServices`).
* Add `globalQuickSearch(q: string)` to `dashboard-api.ts`.

### 2. Global `⌘K` Command Menu (`apps/web/src/components/layout/command-menu.tsx`)

Follow Twenty `DESIGN.md` keyboard-first UX:

* Listens globally for `Ctrl+K` / `Meta+K` (and `Escape` to close).
* Also exposes a sleek clickable search trigger button (`Search or jump to... ⌘K`) in the sidebar of `apps/web/src/app/(dashboard)/layout.tsx`.
* Sections inside the centered modal:
1. **Live Search Results** (debounced 250ms call to `GET /dashboard/search?q=...` showing matching Leads & Campaigns with icons).
2. **Quick Actions** ("Add New Lead", "Import CSV", "Create Campaign", "Manage Services").
3. **Navigate To** (Dashboard, Leads, Pipeline, AI Analysis, Email Studio, Campaigns, Templates, Suppressions, Analytics, Services, Settings).


* Full keyboard navigation (`ArrowUp`, `ArrowDown`, `Enter`).

### 3. Saved Views & Column Customizer in Leads (`apps/web/src/components/leads/leads-manager.tsx`)

* **Saved Views Tab Bar** at top of the Leads workspace:
* Always shows `"All Leads"` + user's saved views as sleek pills (with delete `×` on hover).
* Clicking a saved view immediately applies its `filters` and `visibleColumns`.
* **"Save Current View"** button (appears when filters are active) opens a small dialog to name and save the view.


* **Columns Toggle Popover/Dropdown:** Lets user toggle visibility of `Email/Phone`, `Category/Location`, `Web & Social`, `Status` columns cleanly.

### 4. Service Offerings Manager (`apps/web/src/components/settings/service-offerings-manager.tsx`)

* Colorful card grid showing each MRM service with category pill, starting price badge, pain-point tags, pitch angle, and Edit/Delete actions.
* **"Load MRM Default Services"** button + **"Add Service"** modal.
* Create thin wrapper page `apps/web/src/app/(dashboard)/services/page.tsx` rendering `<ServiceOfferingsManager />`.
* Add **"Services"** (`/services`, `Briefcase` icon) to the sidebar in `apps/web/src/app/(dashboard)/layout.tsx`.

---

## PART D: VERIFY, COMMIT & DUAL-PUSH

1. Run `npm run build` on BOTH `apps/api` and `apps/web` until both pass with 0 TypeScript/compilation errors.
2. Commit with `feat(crm-gaps): implement global Cmd+K command menu, Saved Views, column customizer, and Service Offerings catalog` and dual-push to both GitHub remotes (`git push origin main`).
3. Give me a short Bangla summary (5–6 lines) for my university teacher, then STOP and wait for **Feature 12**.

```

এটি এডিটরে রান করে দাও। Feature 11 পুশ হয়ে গেলেই আমরা **Feature 12 (Multi-Step Drip Campaign Sequences + Daily Quota Reset Cron)** শুরু করব।

```# MRM Outreach AI — Progress & Architecture Log

## Repository Dual-Push Status
- **Repository 1 (Personal):** `https://github.com/muhiburmahin/MRM_Outreach_AI.git`
- **Repository 2 (Organization):** `https://github.com/MRM-Infotech/MRM_Outreach_AI.git`
- **Dual-Push Configured:** Verified. Single `git push origin main` pushes simultaneously to both remotes.

---

## Complete Features Summary (v1.0.0 Milestone Achieved)

### Feature 1: Multi-File Modular Prisma Schema & Database Layer
- Initialized multi-file modular Prisma database architecture with PostgreSQL.
- Structured models into `leads`, `contacts`, `campaigns`, `email-messages`, `ai-analysis`, `website-audit`, `sending-accounts`, and `suppressions`.
- Established high-performance indexing for $O(1)$ duplicate lookups on normalized email, domain, and business name.

### Feature 2: Full Leads CRUD API & Interactive Table UI
- Built NestJS Leads module with paginated queries, search, status filtering, and soft deletes.
- Implemented shadcn/ui interactive data table with column visibility, sorting, and inline editing.

### Feature 3: Direct CSV Ingestion, Smart Column Mapping & Deduplication
- Implemented client-side and server-side CSV streaming parser supporting any column order.
- Built interactive field mapper and preview modal with duplicate cross-matching (`SKIP` or `UPDATE_MISSING_FIELDS`).

### Feature 4: AI Cold Email Generation Worker & Multi-Account SMTP Dispatcher
- Built FastAPI Python background worker leveraging Google Gemini 2.0 Flash for hyper-personalized cold outreach.
- Implemented AES-256 encrypted SMTP accounts storage, connection verification, and open/click tracking pixels.

### Feature 5: Kanban Opportunity Pipeline & Lead Activity Timeline
- Built HTML5 interactive drag-and-drop Kanban pipeline board (`NEW` -> `CONTACTED` -> `REPLIED` -> `OPPORTUNITY` -> `CLOSED`).
- Implemented comprehensive timeline feed tracking stage changes, notes, audit reports, and email deliveries.

### Feature 6: Multi-Tenant JWT Authentication & Main Dashboard
- Implemented secure JWT auth (`/auth/login`, `/auth/register`, `/auth/me`) with `JwtAuthGuard`.
- Fixed Python worker port alignment (`8000` -> `8001`) and built dashboard overview API (`/dashboard/overview`).
- Implemented non-disruptive demo session management and global KPI dashboard.

### Feature 7: Real AI Intelligence Engine (Website Audit & Gemini Analysis)
- Built Python-based `BeautifulSoup4` + `httpx` website scraper auditing performance, SEO, SSL, meta tags, and detected tech stack.
- Built deep business analysis prompt generating value propositions, prospect pain points, and calculated lead scores (0–100).
- Created AI Intelligence Panel with cached database lookups and `/analysis` hub.

### Feature 8: Pro Email Studio, Templates & Suppression Engine
- Built 3-pane Pro Email Studio with real-time responsive desktop/mobile email rendering and test send.
- Created Email Templates engine with dynamic variable substitution (`{{businessName}}`, `{{category}}`, etc.) and starter templates.
- Built CAN-SPAM compliant suppression management with one-click unsubscribe endpoint and domain wildcard blocking.

### Feature 9: CRM Power-Ups (Contacts Management, Advanced Filters & CSV Export)
- Implemented lead contacts management (`LeadContact` model, primary contact flags, add/delete dialogs).
- Built multi-filter criteria drawer and floating bulk-actions bar (bulk stage move, bulk delete).
- Created one-click filtered CSV export endpoint (`/leads/export`).
- Refactored `/leads` to strict component-first Next.js architecture (`leads-manager.tsx`).

### Feature 10: Pro Analytics & AI Cost Dashboard, Amazon SES & Hardening
- Integrated official `@aws-sdk/client-ses` for real Amazon SES cloud email dispatching with graceful fallback simulation.
- Implemented `UsageService` and `UsageController` (`/usage/analytics`) delivering pipeline funnel metrics, delivery breakdowns, campaign leaderboard, and Gemini token cost tracking.
- Hardened API with `GET /health` endpoint, graceful shutdown hooks, and production CORS configuration.
- Built rich Recharts analytics dashboard UI with live KPI metrics and SES quota monitoring.
