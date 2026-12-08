/**
 * Typed development & test fixtures mirroring packages/database/prisma models.
 * Served exclusively via MSW when NEXT_PUBLIC_USE_MOCKS="true" in dev/test.
 * NEVER bundled into production builds.
 */
import type {
  AgentRunRecord,
  ApiKeyRecord,
  AuditLogRecord,
  CampaignRecord,
  DeliveryEventRecord,
  DraftItem,
  DraftSettings,
  EmailValidationStatus,
  ExportJobRecord,
  ImportRunRecord,
  JobItemRecord,
  LeadRecord,
  OrganizationContract,
  SearchRunRecord,
  SendingDomainRecord,
  SuppressionRecord,
  TemplateRecord,
  UsageSummary,
  WebsiteClass,
  WorkspaceMember,
} from '@/contracts';

export const MOCK_ORGANIZATION: OrganizationContract = {
  id: 'org-mrm-0001',
  name: 'MRM Infotech Workspace',
  slug: 'mrm-infotech',
  isActive: true,
};

export const MOCK_MEMBERS: WorkspaceMember[] = [
  {
    id: 'mem-admin-01',
    userId: 'usr-admin-01',
    name: 'Amina Rahman',
    email: 'admin@mrm-demo.example',
    role: 'ADMIN',
    isActive: true,
    status: 'ACTIVE',
    createdAt: '2026-10-01T08:00:00.000Z',
  },
  {
    id: 'mem-manager-02',
    userId: 'usr-manager-02',
    name: 'Tariq Hasan',
    email: 'manager@mrm-demo.example',
    role: 'MANAGER',
    isActive: true,
    status: 'ACTIVE',
    createdAt: '2026-10-12T10:30:00.000Z',
  },
  {
    id: 'mem-viewer-03',
    userId: 'usr-viewer-03',
    name: 'Nadia Karim',
    email: 'viewer@mrm-demo.example',
    role: 'VIEWER',
    isActive: true,
    status: 'ACTIVE',
    createdAt: '2026-11-04T14:15:00.000Z',
  },
];

const WEBSITE_CLASSES: WebsiteClass[] = [
  'NO_WEBSITE',
  'SOCIAL_ONLY',
  'BROKEN',
  'OUTDATED',
  'FUNCTIONAL',
];
const EMAIL_STATUSES: Array<EmailValidationStatus | null> = [
  'VALID',
  'VALID',
  'RISKY',
  'INVALID',
  'UNKNOWN',
  null,
];
const EMAIL_SOURCES = ['UPLOADED', 'CONTACT_PAGE', 'ENRICHMENT_API', 'MANUAL'] as const;
const CATEGORIES = [
  'Restaurant',
  'Dental Clinic',
  'Cafe',
  'Gym',
  'Retail',
  'Bakery',
  'Logistics',
  'Apparel',
  'Law Firm',
  'Pharmacy',
];
const CITIES = ['Dhaka', 'Sylhet', 'Chattogram', 'Rajshahi', 'Khulna'];
const LEAD_STATUSES = [
  'NEW',
  'READY',
  'ANALYZED',
  'QUALIFIED',
  'CONTACTED',
  'REPLIED',
  'CONVERTED',
  'NOT_INTERESTED',
  'EXCLUDED',
];

const BUSINESS_NAMES = [
  'Dhanmondi Spice Kitchen',
  'Zindabazar Tea & Bistro',
  'Sylhet Dental Care Studio',
  'Gulshan Craft Roasters',
  'Banani Fit Hub',
  'Uttara Hardware Depot',
  'Mirpur Ortho Clinic',
  'Surma River Bakery',
  'Chattogram Maritime Logistics',
  'Rajshahi Silk Atelier',
  'Baridhara Smile Dental',
  'Motijheel Tax Advisors',
  'Agrabad Freight Systems',
  'Amberkhana Coffee House',
  'Bashundhara Fitness Lab',
  'Mohakhali Auto Works',
  'Panthapath Eye Center',
  'Lalmatia Artisan Florist',
  'Wari Heritage Sweets',
  'Tejgaon Print Studio',
  'Khulna Seafood Traders',
  'Badda Solar Solutions',
  'Niketan Interior Works',
  'Savar Organic Dairy',
  'Narayanganj Knitwear Co',
  'Gazipur Packaging Mills',
  'Sylhet Travel Desk',
  'Cox Bay Resort Suites',
  'Mymensingh Agri Supply',
  'Comilla Clay Pottery',
  'Jessore Tech Repairs',
  'Bogura Spice Exporters',
  'Rangpur Cold Storage',
  'Dhanmondi Yoga Loft',
  'Gulshan Pet Hospital',
  'Banani Boutique Hotel',
  'Uttara Language Academy',
  'Mirpur Ceramics Mart',
  'Chattogram Tea Auctions',
  'Sylhet Legal Chambers',
];

export const MOCK_LEADS: LeadRecord[] = BUSINESS_NAMES.map((name, idx) => {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const websiteClass = WEBSITE_CLASSES[idx % WEBSITE_CLASSES.length];
  const emailStatus = EMAIL_STATUSES[idx % EMAIL_STATUSES.length];
  const source = EMAIL_SOURCES[idx % EMAIL_SOURCES.length];
  const city = CITIES[idx % CITIES.length];
  const category = CATEGORIES[idx % CATEGORIES.length];
  const status = LEAD_STATUSES[idx % LEAD_STATUSES.length];

  const website =
    websiteClass === 'NO_WEBSITE' || websiteClass === 'SOCIAL_ONLY'
      ? null
      : `https://${slug}.example`;

  const facebookUrl =
    websiteClass === 'SOCIAL_ONLY' || idx % 3 === 0 ? `https://facebook.com/${slug}` : null;

  const businessEmail =
    emailStatus === null
      ? null
      : emailStatus === 'RISKY' && idx % 2 === 0
        ? `founder@gmial.com`
        : emailStatus === 'RISKY'
          ? `info@${slug}.example`
          : emailStatus === 'INVALID'
            ? `broken@@${slug}`
            : `hello@${slug}.example`;

  const emailReasonCode =
    emailStatus === 'VALID'
      ? 'SYNTAX_AND_MX_PASSED'
      : emailStatus === 'RISKY'
        ? idx % 2 === 0
          ? 'POSSIBLE_DOMAIN_TYPO'
          : 'ROLE_BASED_ADDRESS'
        : emailStatus === 'INVALID'
          ? 'INVALID_SYNTAX'
          : emailStatus === 'UNKNOWN'
            ? 'DNS_LOOKUP_TIMEOUT'
            : null;

  const emailSuggestion =
    emailReasonCode === 'POSSIBLE_DOMAIN_TYPO' ? 'founder@gmail.com' : null;

  const hasAudit = websiteClass === 'BROKEN' || websiteClass === 'OUTDATED' || idx < 6;

  return {
    id: `lead-mock-${String(idx + 1).padStart(2, '0')}`,
    organizationId: MOCK_ORGANIZATION.id,
    businessName: name,
    businessCategory: category,
    category,
    businessEmail,
    email: businessEmail,
    emailStatus,
    emailReasonCode,
    emailSuggestion,
    emailSource: businessEmail ? source : null,
    emailCheckedAt: businessEmail ? '2026-12-06T09:00:00.000Z' : null,
    businessPhone: `+880 17${String(10 + idx).padStart(2, '0')}-200${String(100 + idx)}`,
    phone: `+880 17${String(10 + idx).padStart(2, '0')}-200${String(100 + idx)}`,
    website,
    websiteUrl: website,
    websiteClass,
    websiteChecks: {
      reachable: websiteClass !== 'NO_WEBSITE' && websiteClass !== 'SOCIAL_ONLY' && websiteClass !== 'BROKEN',
      hasHttps: websiteClass === 'FUNCTIONAL' || websiteClass === 'OUTDATED',
      hasMobileViewport: websiteClass === 'FUNCTIONAL',
      hasClearCta: websiteClass === 'FUNCTIONAL',
      hasSeoMeta: websiteClass === 'FUNCTIONAL',
      fastLoad: websiteClass === 'FUNCTIONAL',
    },
    facebookUrl,
    address: `Road ${10 + (idx % 20)}, Sector ${1 + (idx % 9)}, ${city}`,
    city,
    country: 'Bangladesh',
    status,
    sourceType: idx % 2 === 0 ? 'AREA_SEARCH' : 'CSV_IMPORT',
    importId: idx % 2 === 1 ? 'imp-mock-01' : null,
    searchRunId: idx % 2 === 0 ? 'srch-mock-01' : null,
    fieldSources: {
      businessName: { source: 'google_places', confidence: 0.98, fetchedAt: '2026-12-05T08:00:00.000Z' },
      phone: { source: 'google_places', confidence: 0.94, fetchedAt: '2026-12-05T08:00:00.000Z' },
      ...(businessEmail
        ? { email: { source: source.toLowerCase(), confidence: 0.89, fetchedAt: '2026-12-06T09:00:00.000Z' } }
        : {}),
    },
    emailHistory: businessEmail
      ? [
          {
            checkedAt: '2026-12-06T09:00:00.000Z',
            status: emailStatus!,
            reasonCode: emailReasonCode,
            suggestion: emailSuggestion,
          },
        ]
      : [],
    websiteAudits: hasAudit
      ? [
          {
            id: `audit-mock-${String(idx + 1).padStart(2, '0')}`,
            url: website ?? facebookUrl,
            status: 'COMPLETED',
            performanceScore: websiteClass === 'FUNCTIONAL' ? 91 : websiteClass === 'OUTDATED' ? 54 : 25,
            seoScore: websiteClass === 'FUNCTIONAL' ? 88 : 42,
            mobileFriendly: websiteClass === 'FUNCTIONAL',
            hasHttps: websiteClass !== 'BROKEN' && Boolean(website),
            hasMobileViewport: websiteClass === 'FUNCTIONAL',
            cleanedContentSummary: `${name} (${category} in ${city}) audited for SSL, mobile viewport, SEO meta description, and lead capture CTA.`,
            findings: [
              {
                id: `find-${idx + 1}-a`,
                evidenceId: `EV-${idx + 1}01`,
                claim:
                  websiteClass === 'NO_WEBSITE'
                    ? 'Business has no standalone website'
                    : 'Missing responsive mobile viewport meta tag',
                evidenceSnippet:
                  websiteClass === 'NO_WEBSITE'
                    ? 'Google Places record returned websiteUri = null.'
                    : '<head> contains title and stylesheet only; no viewport tag.',
                severity: 'high',
              },
              {
                id: `find-${idx + 1}-b`,
                evidenceId: `EV-${idx + 1}02`,
                claim: 'No above-the-fold inquiry or booking CTA detected',
                evidenceSnippet: 'Primary hero lists phone number text without an interactive form.',
                severity: 'medium',
              },
            ],
            auditedAt: '2026-12-06T12:30:00.000Z',
          },
        ]
      : [],
    createdAt: `2026-12-0${1 + (idx % 7)}T10:00:00.000Z`,
  };
});

export const MOCK_IMPORTS: ImportRunRecord[] = [
  {
    id: 'imp-mock-01',
    fileName: 'dhaka-restaurants-dec.csv',
    status: 'COMPLETED',
    totalRows: 52,
    validRows: 40,
    duplicateRows: 7,
    rejectedRows: 5,
    createdAt: '2026-12-05T11:00:00.000Z',
  },
];

export const MOCK_SEARCH_RUNS: SearchRunRecord[] = [
  {
    id: 'srch-mock-01',
    area: 'Dhanmondi, Dhaka',
    category: 'Restaurant',
    keyword: 'family dining',
    excludeFunctionalWebsites: true,
    status: 'COMPLETED',
    progressPct: 100,
    gridCellsTotal: 9,
    gridCellsCompleted: 9,
    foundCount: 34,
    createdCount: 20,
    skippedCount: 14,
    createdAt: '2026-12-06T08:15:00.000Z',
  },
];

export const MOCK_TEMPLATES: TemplateRecord[] = [
  {
    id: 'tpl-mock-01',
    name: 'Dhanmondi Restaurant Outreach',
    headers: [
      'Business Name',
      'Phone',
      'Address',
      'Facebook Link',
      'Email Validation Status',
      'Owner Favorite Dish',
    ],
    columnMapping: {
      'Business Name': 'businessName',
      Phone: 'phone',
      Address: 'address',
      'Facebook Link': 'facebookUrl',
      'Email Validation Status': 'emailStatus',
      'Owner Favorite Dish': null,
    },
    unsupportedColumns: ['Owner Favorite Dish'],
    createdAt: '2026-12-04T09:00:00.000Z',
  },
];

export const MOCK_EXPORTS: ExportJobRecord[] = [
  {
    id: 'exp-mock-completed',
    status: 'COMPLETED',
    templateId: 'tpl-mock-01',
    templateName: 'Dhanmondi Restaurant Outreach',
    rowCount: 24,
    selectedColumns: ['businessName', 'phone', 'address', 'facebookUrl', 'emailStatus'],
    downloadUrl: '/api/exports/exp-mock-completed/download',
    downloadExpiresAt: '2026-12-15T12:00:00.000Z',
    errorMessage: null,
    createdAt: '2026-12-07T09:00:00.000Z',
    completedAt: '2026-12-07T09:00:04.000Z',
  },
  {
    id: 'exp-mock-queued',
    status: 'QUEUED',
    templateId: 'tpl-mock-01',
    templateName: 'Dhanmondi Restaurant Outreach',
    rowCount: 0,
    selectedColumns: ['businessName', 'email', 'emailStatus'],
    downloadUrl: null,
    downloadExpiresAt: null,
    errorMessage: null,
    createdAt: '2026-12-08T10:00:00.000Z',
    completedAt: null,
  },
  {
    id: 'exp-mock-processing',
    status: 'PROCESSING',
    templateId: null,
    templateName: 'Custom Column Export',
    rowCount: 0,
    selectedColumns: ['businessName', 'city', 'website'],
    downloadUrl: null,
    downloadExpiresAt: null,
    errorMessage: null,
    createdAt: '2026-12-08T10:02:00.000Z',
    completedAt: null,
  },
  {
    id: 'exp-mock-failed',
    status: 'FAILED',
    templateId: null,
    templateName: 'Broken Export Attempt',
    rowCount: 0,
    selectedColumns: ['businessName'],
    downloadUrl: null,
    downloadExpiresAt: null,
    errorMessage: 'Export storage write timed out. Retry the export.',
    createdAt: '2026-12-06T16:00:00.000Z',
    completedAt: null,
  },
  {
    id: 'exp-mock-expired',
    status: 'COMPLETED',
    templateId: 'tpl-mock-01',
    templateName: 'Expired November Sheet',
    rowCount: 18,
    selectedColumns: ['businessName', 'email'],
    downloadUrl: '/api/exports/exp-mock-expired/download',
    downloadExpiresAt: '2026-11-30T00:00:00.000Z',
    errorMessage: null,
    createdAt: '2026-11-28T10:00:00.000Z',
    completedAt: '2026-11-28T10:00:03.000Z',
  },
];

export const MOCK_CAMPAIGNS: CampaignRecord[] = [
  {
    id: 'camp-mock-01',
    name: 'Dhaka No-Website Restaurants Q4',
    description: 'Outreach offering mobile-ready menu websites to Dhaka restaurants.',
    status: 'PAUSED',
    dailyLimit: 50,
    timezone: 'Asia/Dhaka',
    sendWindow: '09:30 - 17:30',
    senderIdentity: 'outreach@mail.mrminfotech.com',
    trackOpens: false,
    trackClicks: false,
    sentCount: 52,
    deliveredCount: 48,
    hardBounceCount: 3,
    complaintCount: 1,
    unsubscribeCount: 1,
    autoPauseReason:
      'Auto-paused: Hard bounce rate reached 5.8% (3/52, sample >= 50) and 1 SES complaint received.',
    createdAt: '2026-12-05T09:00:00.000Z',
  },
  {
    id: 'camp-mock-02',
    name: 'Sylhet Dental Clinics Audit Outreach',
    description: 'Personalized audit notes for dental clinics missing online booking.',
    status: 'DRAFT',
    dailyLimit: 30,
    timezone: 'Asia/Dhaka',
    sendWindow: '10:00 - 16:00',
    senderIdentity: 'outreach@mail.mrminfotech.com',
    trackOpens: false,
    trackClicks: false,
    sentCount: 0,
    deliveredCount: 0,
    hardBounceCount: 0,
    complaintCount: 0,
    unsubscribeCount: 0,
    autoPauseReason: null,
    createdAt: '2026-12-07T14:00:00.000Z',
  },
];

export const MOCK_DRAFTS: DraftItem[] = [
  {
    id: 'draft-mock-01',
    leadId: 'lead-mock-01',
    campaignId: 'camp-mock-01',
    subject: 'Website idea for Dhanmondi Spice Kitchen',
    bodyText:
      'Hello Dhanmondi Spice Kitchen team,\n\nI noticed your restaurant on Road 27 has a strong local following on Facebook without a standalone website for menu browsing and table reservations.\n\nWould you be open to a brief 5-minute preview?\n\nBest regards,\nMRM Infotech Team',
    status: 'DRAFT',
    blockedReason: null,
    llmProvider: 'gemini',
    llmModel: 'gemini-2.5-flash',
    lead: {
      id: 'lead-mock-01',
      businessName: 'Dhanmondi Spice Kitchen',
      businessEmail: 'hello@dhanmondispicekitchen.example',
      emailStatus: 'VALID',
      website: null,
      city: 'Dhaka',
    },
    auditEvidence: MOCK_LEADS[0].websiteAudits ?? [] ? MOCK_LEADS[0].websiteAudits![0].findings : [],
    createdAt: '2026-12-07T11:00:00.000Z',
  },
  {
    id: 'draft-mock-02',
    leadId: 'lead-mock-03',
    campaignId: 'camp-mock-02',
    subject: 'Mobile booking improvement for Sylhet Dental Care Studio',
    bodyText:
      'Hello Sylhet Dental Care Studio team,\n\nWhile reviewing your clinic page, we noticed no mobile viewport configuration and no direct online appointment form.\n\nHappy to share a short checklist if useful.\n\nBest regards,\nMRM Infotech Team',
    status: 'APPROVED',
    blockedReason: null,
    llmProvider: 'gemini',
    llmModel: 'gemini-2.5-flash',
    lead: {
      id: 'lead-mock-03',
      businessName: 'Sylhet Dental Care Studio',
      businessEmail: 'info@sylhetdentalcarestudio.example',
      emailStatus: 'RISKY',
      website: 'https://sylhetdentalcarestudio.example',
      city: 'Sylhet',
    },
    auditEvidence: MOCK_LEADS[2].websiteAudits![0].findings,
    createdAt: '2026-12-07T11:30:00.000Z',
  },
  {
    id: 'draft-mock-03',
    leadId: 'lead-mock-04',
    campaignId: 'camp-mock-01',
    subject: 'Quick note for Gulshan Craft Roasters',
    bodyText:
      'Hello Gulshan Craft Roasters team,\n\nWe reviewed your cafe site and noted an opportunity to add direct wholesale inquiry forms.',
    status: 'REJECTED',
    blockedReason: null,
    llmProvider: 'gemini',
    llmModel: 'gemini-2.5-flash',
    lead: {
      id: 'lead-mock-04',
      businessName: 'Gulshan Craft Roasters',
      businessEmail: 'founder@gmial.com',
      emailStatus: 'RISKY',
      website: 'https://gulshancraftroasters.example',
      city: 'Dhaka',
    },
    auditEvidence: MOCK_LEADS[3].websiteAudits![0].findings,
    createdAt: '2026-12-07T12:00:00.000Z',
  },
  {
    id: 'draft-mock-04',
    leadId: 'lead-mock-05',
    campaignId: 'camp-mock-01',
    subject: 'Blocked draft for Banani Fit Hub',
    bodyText: 'Draft cannot be scheduled because the recipient email is invalid.',
    status: 'BLOCKED',
    blockedReason: 'Recipient email failed syntax validation (INVALID_SYNTAX).',
    llmProvider: 'gemini',
    llmModel: 'gemini-2.5-flash',
    lead: {
      id: 'lead-mock-05',
      businessName: 'Banani Fit Hub',
      businessEmail: 'broken@@bananifithub',
      emailStatus: 'INVALID',
      website: null,
      city: 'Dhaka',
    },
    auditEvidence: [],
    createdAt: '2026-12-07T12:15:00.000Z',
  },
];

export const MOCK_DRAFT_SETTINGS: DraftSettings = {
  tone: 'consultative',
  language: 'English',
  length: 'short',
  signature: 'Best regards,\nMRM Infotech Team',
  offeredServices: ['Mobile Website Redesign', 'Online Booking Integration', 'Local SEO'],
};

export const MOCK_DELIVERY_EVENTS: DeliveryEventRecord[] = [
  {
    id: 'evt-mock-01',
    campaignId: 'camp-mock-01',
    leadEmail: 'hello@dhanmondispicekitchen.example',
    leadName: 'Dhanmondi Spice Kitchen',
    type: 'DELIVERED',
    detail: 'Amazon SES accepted message.',
    occurredAt: '2026-12-07T09:10:00.000Z',
  },
  {
    id: 'evt-mock-02',
    campaignId: 'camp-mock-01',
    leadEmail: 'bounced@uttarahardwaredepot.example',
    leadName: 'Uttara Hardware Depot',
    type: 'BOUNCED',
    detail: '550 5.1.1 Permanent hard bounce (auto-suppressed).',
    occurredAt: '2026-12-07T09:14:00.000Z',
  },
  {
    id: 'evt-mock-03',
    campaignId: 'camp-mock-01',
    leadEmail: 'complaint@bananifithub.example',
    leadName: 'Banani Fit Hub',
    type: 'COMPLAINT',
    detail: 'Amazon SNS feedback loop complaint (triggered campaign auto-pause).',
    occurredAt: '2026-12-07T09:20:00.000Z',
  },
  {
    id: 'evt-mock-04',
    campaignId: 'camp-mock-01',
    leadEmail: 'optout@surmabakery.example',
    leadName: 'Surma River Bakery',
    type: 'UNSUBSCRIBED',
    detail: 'Recipient completed one-click unsubscribe.',
    occurredAt: '2026-12-07T09:30:00.000Z',
  },
];

export const MOCK_SENDING_DOMAINS: SendingDomainRecord[] = [
  {
    id: 'send-mock-01',
    domain: 'mail.mrminfotech.com',
    fromEmail: 'outreach@mail.mrminfotech.com',
    fromName: 'MRM Infotech Outreach',
    spfStatus: 'PASS',
    dkimStatus: 'PASS',
    dmarcStatus: 'PASS',
    warmupStage: 'Stage 2 (50/day cap)',
    dailyCap: 50,
    usedToday: 18,
    lastCheckedAt: '2026-12-08T08:00:00.000Z',
  },
  {
    id: 'send-mock-02',
    domain: 'hello.mrminfotech.com',
    fromEmail: 'team@hello.mrminfotech.com',
    fromName: 'MRM Team',
    spfStatus: 'PASS',
    dkimStatus: 'PENDING',
    dmarcStatus: 'FAIL',
    warmupStage: 'Not started (DNS incomplete)',
    dailyCap: 25,
    usedToday: 0,
    lastCheckedAt: '2026-12-08T08:00:00.000Z',
  },
];

export const MOCK_SUPPRESSIONS: SuppressionRecord[] = [
  {
    id: 'sup-mock-01',
    email: 'optout@surmabakery.example',
    normalizedEmail: 'optout@surmabakery.example',
    reason: 'UNSUBSCRIBED',
    details: 'Unsubscribed via signed RFC 8058 link.',
    createdAt: '2026-12-07T09:30:00.000Z',
  },
];

export const MOCK_AGENT_RUNS: AgentRunRecord[] = [
  {
    id: 'run-mock-01',
    prompt:
      'Find restaurants in Dhanmondi with no website, validate emails, and prepare a formula-safe Excel export.',
    llmProvider: 'gemini',
    llmModel: 'gemini-2.5-flash',
    status: 'AWAITING_APPROVAL',
    estimatedLeadCount: 35,
    estimatedCostUsd: 0.112,
    unsupportedFields: [],
    clarifyingQuestion: null,
    parsedPlan: {
      location: 'Dhanmondi',
      category: 'Restaurant',
      requestedColumns: ['businessName', 'phone', 'address', 'facebookUrl', 'emailStatus'],
      steps: [
        {
          tool: 'search_places',
          description: 'Search Dhanmondi restaurants across sub-areas and filter no-website targets.',
        },
        {
          tool: 'validate_emails',
          description: 'Run four-state syntax, MX, disposable, and role-based checks.',
        },
        {
          tool: 'export_excel',
          description: 'Generate formula-safe XLSX export with provenance tab.',
        },
      ],
    },
    executionSummary: null,
    createdAt: '2026-12-08T09:00:00.000Z',
  },
];

export const MOCK_JOBS: JobItemRecord[] = [
  {
    id: 'job-01',
    queue: 'mrm-v11-exports',
    name: 'generate-xlsx',
    status: 'QUEUED',
    attempts: 0,
    errorMessage: null,
    createdAt: '2026-12-08T10:00:00.000Z',
  },
  {
    id: 'job-02',
    queue: 'website-audit',
    name: 'audit-website',
    status: 'RUNNING',
    attempts: 1,
    errorMessage: null,
    createdAt: '2026-12-08T10:01:00.000Z',
  },
  {
    id: 'job-03',
    queue: 'email-validation',
    name: 'validate-batch',
    status: 'FAILED',
    attempts: 2,
    errorMessage: 'Transient DNS timeout while checking mx records.',
    createdAt: '2026-12-08T09:45:00.000Z',
  },
  {
    id: 'job-04',
    queue: 'outreach-send',
    name: 'ses-dispatch',
    status: 'DEAD',
    attempts: 3,
    errorMessage: 'Campaign auto-paused before dispatch.',
    createdAt: '2026-12-07T09:21:00.000Z',
  },
];

export const MOCK_AUDIT_LOGS: AuditLogRecord[] = [
  {
    id: 'log-01',
    action: 'CAMPAIGN_AUTO_PAUSED',
    actorEmail: 'system@mrm-demo.example',
    entityType: 'Campaign',
    entityId: 'camp-mock-01',
    createdAt: '2026-12-07T09:20:05.000Z',
  },
  {
    id: 'log-02',
    action: 'SUPPRESSION_ADDED',
    actorEmail: 'admin@mrm-demo.example',
    entityType: 'Suppression',
    entityId: 'sup-mock-01',
    createdAt: '2026-12-07T09:30:02.000Z',
  },
  {
    id: 'log-03',
    action: 'EXPORT_CREATED',
    actorEmail: 'manager@mrm-demo.example',
    entityType: 'ExportJob',
    entityId: 'exp-mock-completed',
    createdAt: '2026-12-07T09:00:01.000Z',
  },
];

export const MOCK_API_KEYS: ApiKeyRecord[] = [
  {
    id: 'key-01',
    name: 'CI Export Reader',
    prefix: 'mrm_live_',
    last4: '8a4f',
    scopes: ['leads:read', 'exports:read'],
    createdAt: '2026-11-15T12:00:00.000Z',
    revokedAt: null,
  },
];

export const MOCK_USAGE: UsageSummary = {
  llmCostUsd: 4.82,
  llmMonthlyCapUsd: 25.0,
  emailsSentToday: 18,
  dailySendCap: 50,
  bounceRatePct: 2.1,
  complaintRatePct: 0.05,
  activeUsersCount: 3,
};
