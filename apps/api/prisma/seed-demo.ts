import path from 'node:path';
import dotenv from 'dotenv';
import {
  AgentRunStatus,
  DraftStatus,
  EmailSource,
  EmailValidationStatus,
  LeadStatus,
  Prisma,
  PrismaClient,
  SuppressionReason,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import { hashPassword } from '../src/common/utils/password.util';
import { withWorkspace } from '../src/prisma/tenant-prisma';

dotenv.config({ path: path.resolve(__dirname, '../.env') });
if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('user:password@localhost')) {
  dotenv.config({ path: path.resolve(__dirname, '../../../.env'), override: true });
}

// Security Checklist Guard: NEVER allow default demo credentials in production
if (process.env.NODE_ENV === 'production' || process.env.ALLOW_DEMO_SEED !== 'true') {
  console.error(
    'Refusing to run demo seeder. Set NODE_ENV=development and ALLOW_DEMO_SEED=true for local demos only.',
  );
  process.exit(1);
}

const prisma = new PrismaClient();

async function seedDemo() {
  const demoPassword = process.env.DEMO_USER_PASSWORD ?? 'LocalDevOnly!2026';
  const passwordHash = hashPassword(demoPassword);

  const organization = await prisma.organization.upsert({
    where: { slug: 'mrm-demo' },
    update: { name: 'MRM Demo Workspace', isActive: true },
    create: {
      name: 'MRM Demo Workspace',
      slug: 'mrm-demo',
      isActive: true,
    },
  });

  const seedUsers = [
    { email: 'admin@mrm-demo.example', name: 'Amina Rahman (Admin)', role: UserRole.OWNER },
    { email: 'manager@mrm-demo.example', name: 'Tariq Hasan (Manager)', role: UserRole.MEMBER },
    { email: 'viewer@mrm-demo.example', name: 'Nadia Karim (Viewer)', role: UserRole.VIEWER },
  ];

  let adminUserId = '';
  for (const spec of seedUsers) {
    const upserted = await prisma.user.upsert({
      where: { email: spec.email },
      update: { name: spec.name, passwordHash, isActive: true },
      create: {
        email: spec.email,
        passwordHash,
        name: spec.name,
        emailVerifiedAt: new Date(),
        isActive: true,
      },
    });
    if (spec.role === UserRole.OWNER) adminUserId = upserted.id;

    await prisma.membership.upsert({
      where: {
        organizationId_userId: {
          organizationId: organization.id,
          userId: upserted.id,
        },
      },
      update: { role: spec.role },
      create: {
        organizationId: organization.id,
        userId: upserted.id,
        role: spec.role,
      },
    });
  }
  const user = { id: adminUserId };

  const now = new Date();
  const checkedIso = now.toISOString();

  await withWorkspace(prisma, organization.id, async (tx) => {
    // 1. Seed 8 realistic Dhaka & Sylhet leads covering all Proposal v1.1 states
    const demoLeads: Array<
      Omit<Prisma.LeadUncheckedCreateInput, 'organizationId' | 'createdById'>
    > = [
      {
        businessName: 'Dhanmondi Spice Kitchen',
        normalizedBusinessName: 'dhanmondi spice kitchen',
        businessCategory: 'Restaurant',
        businessEmail: 'hello@dhanmondispice.example',
        normalizedEmail: 'hello@dhanmondispice.example',
        emailStatus: EmailValidationStatus.VALID,
        verificationStatus: VerificationStatus.VALID,
        emailReasonCode: 'SYNTAX_AND_MX_PASSED',
        emailSource: EmailSource.CONTACT_PAGE,
        emailCheckedAt: now,
        businessPhone: '+880 1711-200101',
        address: 'House 14, Road 27, Dhanmondi',
        city: 'Dhaka',
        country: 'Bangladesh',
        website: null,
        facebookUrl: 'https://facebook.com/dhanmondispice',
        socialLinks: { facebook: 'https://facebook.com/dhanmondispice' },
        fieldSources: {
          businessName: { source: 'google_places', confidence: 0.98, fetchedAt: checkedIso },
          phone: { source: 'google_places', confidence: 0.95, fetchedAt: checkedIso },
          email: { source: 'contact_page', confidence: 0.9, fetchedAt: checkedIso },
        },
        status: LeadStatus.QUALIFIED,
      },
      {
        businessName: 'Zindabazar Tea & Bistro',
        normalizedBusinessName: 'zindabazar tea & bistro',
        businessCategory: 'Restaurant',
        businessEmail: null, // No email — exportable to XLSX, blocked from campaigns
        normalizedEmail: null,
        emailStatus: null,
        verificationStatus: VerificationStatus.UNKNOWN,
        businessPhone: '+880 1712-300202',
        address: 'West Zindabazar Main Road',
        city: 'Sylhet',
        country: 'Bangladesh',
        website: null,
        facebookUrl: 'https://facebook.com/zindabazartea',
        socialLinks: { facebook: 'https://facebook.com/zindabazartea' },
        fieldSources: {
          businessName: { source: 'google_places', confidence: 0.98, fetchedAt: checkedIso },
          phone: { source: 'google_places', confidence: 0.94, fetchedAt: checkedIso },
        },
        status: LeadStatus.NEW,
      },
      {
        businessName: 'Sylhet Dental Care Studio',
        normalizedBusinessName: 'sylhet dental care studio',
        businessCategory: 'Dental Clinic',
        businessEmail: 'info@sylhetdental.example',
        normalizedEmail: 'info@sylhetdental.example',
        emailStatus: EmailValidationStatus.RISKY,
        verificationStatus: VerificationStatus.RISKY,
        emailReasonCode: 'ROLE_BASED_ADDRESS',
        emailSource: EmailSource.CONTACT_PAGE,
        emailCheckedAt: now,
        businessPhone: '+880 1713-400303',
        address: 'Amberkhana Point, Sylhet',
        city: 'Sylhet',
        country: 'Bangladesh',
        website: 'https://sylhetdental.example',
        normalizedDomain: 'sylhetdental.example',
        facebookUrl: 'https://facebook.com/sylhetdental',
        socialLinks: { facebook: 'https://facebook.com/sylhetdental' },
        fieldSources: {
          websiteUrl: { source: 'google_places', confidence: 0.96, fetchedAt: checkedIso },
        },
        status: LeadStatus.NEW,
      },
      {
        businessName: 'Gulshan Craft Roasters',
        normalizedBusinessName: 'gulshan craft roasters',
        businessCategory: 'Cafe',
        businessEmail: 'founder@gmial.com',
        normalizedEmail: 'founder@gmial.com',
        emailStatus: EmailValidationStatus.RISKY,
        verificationStatus: VerificationStatus.RISKY,
        emailReasonCode: 'POSSIBLE_DOMAIN_TYPO',
        emailSuggestion: 'founder@gmail.com', // Suggested only, never silently altered
        emailSource: EmailSource.UPLOADED,
        emailCheckedAt: now,
        businessPhone: '+880 1714-500404',
        address: 'Road 45, Gulshan 2',
        city: 'Dhaka',
        country: 'Bangladesh',
        website: 'https://gulshancraft.example',
        normalizedDomain: 'gulshancraft.example',
        status: LeadStatus.NEW,
      },
      {
        businessName: 'Banani Fit Hub',
        normalizedBusinessName: 'banani fit hub',
        businessCategory: 'Gym',
        businessEmail: 'broken-email@@invalid-domain',
        normalizedEmail: 'broken-email@@invalid-domain',
        emailStatus: EmailValidationStatus.INVALID,
        verificationStatus: VerificationStatus.INVALID,
        emailReasonCode: 'INVALID_SYNTAX',
        emailSource: EmailSource.UPLOADED,
        emailCheckedAt: now,
        businessPhone: '+880 1715-600505',
        address: 'Block E, Banani',
        city: 'Dhaka',
        country: 'Bangladesh',
        website: null,
        status: LeadStatus.EXCLUDED,
      },
      {
        businessName: 'Uttara Hardware Depot',
        normalizedBusinessName: 'uttara hardware depot',
        businessCategory: 'Retail',
        businessEmail: 'sales@timeout-check.example',
        normalizedEmail: 'sales@timeout-check.example',
        emailStatus: EmailValidationStatus.UNKNOWN,
        verificationStatus: VerificationStatus.UNKNOWN,
        emailReasonCode: 'DNS_LOOKUP_TIMEOUT',
        emailSource: EmailSource.UPLOADED,
        emailCheckedAt: now,
        businessPhone: '+880 1716-700606',
        address: 'Sector 7, Uttara',
        city: 'Dhaka',
        country: 'Bangladesh',
        website: 'https://uttarahardware.example',
        normalizedDomain: 'uttarahardware.example',
        status: LeadStatus.NEW,
      },
      {
        // Formula-injection live test row (neutralized on XLSX export)
        businessName: '=SUM(1,2) Security Test Cafe',
        normalizedBusinessName: '=sum(1,2) security test cafe',
        businessCategory: 'Cafe',
        businessEmail: 'owner@securitytestcafe.example',
        normalizedEmail: 'owner@securitytestcafe.example',
        emailStatus: EmailValidationStatus.VALID,
        verificationStatus: VerificationStatus.VALID,
        emailReasonCode: 'SYNTAX_AND_MX_PASSED',
        emailSource: EmailSource.UPLOADED,
        emailCheckedAt: now,
        businessPhone: '+880 1717-800707',
        address: 'Road 9A, Dhanmondi',
        city: 'Dhaka',
        country: 'Bangladesh',
        website: null,
        status: LeadStatus.QUALIFIED,
      },
      {
        businessName: 'Surma River Bakery',
        normalizedBusinessName: 'surma river bakery',
        businessCategory: 'Bakery',
        businessEmail: 'optout@surmabakery.example',
        normalizedEmail: 'optout@surmabakery.example',
        emailStatus: EmailValidationStatus.VALID,
        verificationStatus: VerificationStatus.VALID,
        emailReasonCode: 'SYNTAX_AND_MX_PASSED',
        emailSource: EmailSource.UPLOADED,
        emailCheckedAt: now,
        businessPhone: '+880 1718-900808',
        address: 'Bandarbazar, Sylhet',
        city: 'Sylhet',
        country: 'Bangladesh',
        website: 'https://surmabakery.example',
        normalizedDomain: 'surmabakery.example',
        status: LeadStatus.EXCLUDED,
      },
      {
        businessName: 'Chattogram Maritime Logistics',
        normalizedBusinessName: 'chattogram maritime logistics',
        businessCategory: 'Logistics',
        businessEmail: 'ops@ctgmaritime.example',
        normalizedEmail: 'ops@ctgmaritime.example',
        emailStatus: EmailValidationStatus.VALID,
        verificationStatus: VerificationStatus.VALID,
        emailReasonCode: 'SYNTAX_AND_MX_PASSED',
        emailSource: EmailSource.ENRICHMENT_API,
        emailCheckedAt: now,
        businessPhone: '+880 1719-100909',
        address: 'Agrabad C/A',
        city: 'Chattogram',
        country: 'Bangladesh',
        website: 'https://ctgmaritime.example',
        normalizedDomain: 'ctgmaritime.example',
        status: LeadStatus.READY,
      },
      {
        businessName: 'Rajshahi Silk Atelier',
        normalizedBusinessName: 'rajshahi silk atelier',
        businessCategory: 'Apparel',
        businessEmail: 'studio@rajshahisilk.example',
        normalizedEmail: 'studio@rajshahisilk.example',
        emailStatus: EmailValidationStatus.VALID,
        verificationStatus: VerificationStatus.VALID,
        emailReasonCode: 'SYNTAX_AND_MX_PASSED',
        emailSource: EmailSource.CONTACT_PAGE,
        emailCheckedAt: now,
        businessPhone: '+880 1720-201010',
        address: 'Shaheb Bazar Road',
        city: 'Rajshahi',
        country: 'Bangladesh',
        website: null,
        facebookUrl: 'https://facebook.com/rajshahisilk',
        socialLinks: { facebook: 'https://facebook.com/rajshahisilk' },
        status: LeadStatus.QUALIFIED,
      },
    ];

    let auditedLeadId: string | null = null;
    let draftedLeadId: string | null = null;

    for (const item of demoLeads) {
      const existing = item.normalizedEmail
        ? await tx.lead.findUnique({
            where: {
              organizationId_normalizedEmail: {
                organizationId: organization.id,
                normalizedEmail: item.normalizedEmail,
              },
            },
          })
        : await tx.lead.findFirst({
            where: {
              organizationId: organization.id,
              businessName: item.businessName,
            },
          });

      const saved =
        existing ??
        (await tx.lead.create({
          data: { ...item, organizationId: organization.id, createdById: user.id },
        }));

      if (saved.businessName === 'Sylhet Dental Care Studio') auditedLeadId = saved.id;
      if (saved.businessName === 'Dhanmondi Spice Kitchen') draftedLeadId = saved.id;
    }

    // 2. Seed Suppression Entry (persists even if lead is deleted)
    await tx.suppression.upsert({
      where: {
        organizationId_normalizedEmail: {
          organizationId: organization.id,
          normalizedEmail: 'optout@surmabakery.example',
        },
      },
      update: {},
      create: {
        organizationId: organization.id,
        email: 'optout@surmabakery.example',
        normalizedEmail: 'optout@surmabakery.example',
        reason: SuppressionReason.UNSUBSCRIBED,
      },
    });

    // 3. Seed Saved Template with 1 intentional unsupported column
    const existingTemplate = await tx.template.findFirst({
      where: {
        organizationId: organization.id,
        name: 'Dhanmondi Restaurant Outreach',
      },
    });
    if (!existingTemplate) {
      await tx.template.create({
        data: {
          organizationId: organization.id,
          createdById: user.id,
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
        },
      });
    }

    // 4. Seed Cleaned WebsiteAudit (no raw HTML stored)
    if (auditedLeadId) {
      const existingAudit = await tx.websiteAudit.findFirst({
        where: { organizationId: organization.id, leadId: auditedLeadId },
      });
      if (!existingAudit) {
        await tx.websiteAudit.create({
          data: {
            organizationId: organization.id,
            leadId: auditedLeadId,
            url: 'https://sylhetdental.example',
            llmProvider: 'gemini',
            llmModel: 'gemini-2.5-flash',
            cleanedContentSummary:
              'Dental clinic landing page listing orthodontics and root canal services in Amberkhana, Sylhet. No online booking form or mobile viewport meta tag detected.',
            findings: [
              {
                claim: 'Missing mobile viewport meta tag',
                evidenceSnippet: '<head> contains title and stylesheet only; no viewport tag.',
                severity: 'high',
              },
              {
                claim: 'No online appointment CTA above the fold',
                evidenceSnippet: 'Primary hero lists a phone number only with no booking form.',
                severity: 'medium',
              },
            ],
            hasMobileViewport: false,
            hasHttps: true,
          },
        });
      }
    }

    // 5. Seed Human-Reviewed Draft (status DRAFT — never auto-sent)
    if (draftedLeadId) {
      const existingDraft = await tx.draft.findFirst({
        where: { organizationId: organization.id, leadId: draftedLeadId },
      });
      if (!existingDraft) {
        await tx.draft.create({
          data: {
            organizationId: organization.id,
            leadId: draftedLeadId,
            llmProvider: 'gemini',
            llmModel: 'gemini-2.5-flash',
            subject: 'Quick website idea for Dhanmondi Spice Kitchen',
            bodyText:
              'Hi team at Dhanmondi Spice Kitchen,\n\nI noticed your Road 27 restaurant has an active Facebook presence but no dedicated website for direct menu browsing and table bookings. Would you be open to a quick 5-minute preview?\n\nBest regards,\nMRM Infotech',
            status: DraftStatus.DRAFT,
          },
        });
      }
    }

    // 6. Seed Pending AgentRun (AWAITING_APPROVAL) for reliable offline demo fallback
    const existingRun = await tx.agentRun.findFirst({
      where: {
        organizationId: organization.id,
        status: AgentRunStatus.AWAITING_APPROVAL,
      },
    });
    if (!existingRun) {
      await tx.agentRun.create({
        data: {
          organizationId: organization.id,
          createdById: user.id,
          prompt:
            'Find restaurants in Dhanmondi that have no website. Give me an Excel with name, phone, address and Facebook link, and mark which emails are valid.',
          llmProvider: 'gemini',
          llmModel: 'gemini-2.5-flash',
          parsedPlan: {
            needsClarification: false,
            clarifyingQuestion: null,
            location: 'Dhanmondi',
            category: 'restaurant',
            filters: { noWebsiteOnly: true },
            requestedColumns: [
              'businessName',
              'phone',
              'address',
              'facebookUrl',
              'emailStatus',
            ],
            unsupportedFields: [],
            estimatedLeadCount: 40,
            steps: [
              {
                tool: 'search_places',
                description:
                  'Search Dhanmondi restaurants across sub-areas and filter no-website leads',
                params: { location: 'Dhanmondi', category: 'restaurant' },
              },
              {
                tool: 'validate_emails',
                description: 'Run four-state syntax, MX, disposable, and role-based checks',
                params: {},
              },
              {
                tool: 'export_excel',
                description:
                  'Generate formula-safe XLSX with requested columns and provenance sheet',
                params: {},
              },
            ],
          },
          estimatedLeadCount: 40,
          estimatedCostUsd: 0.112,
          unsupportedFields: [],
          status: AgentRunStatus.AWAITING_APPROVAL,
        },
      });
    }
  });

  console.log('Demo seed complete (development only):');
  console.log('  Workspace : mrm-demo (1 workspace, 3 role users, 10 leads)');
  console.log('  Users     : admin@mrm-demo.example (OWNER), manager@mrm-demo.example (MEMBER), viewer@mrm-demo.example (VIEWER)');
  console.log('  Password  : [REDACTED - set via DEMO_USER_PASSWORD]');
}

seedDemo()
  .catch((err) => {
    console.error('[SEED_DEMO_ERROR]', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
