import '../src/config/load-env';
import path from 'node:path';
import dotenv from 'dotenv';
import {
  AgentRunStatus,
  AnalysisStatus,
  CampaignStatus,
  DraftStatus,
  EmailSource,
  EmailValidationStatus,
  LeadStatus,
  OpportunityPriority,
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
  const demoEmail = 'demo@mrminfotech.com';
  const demoPassword = process.env.DEMO_USER_PASSWORD ?? 'DemoPass!2026';
  const passwordHash = hashPassword(demoPassword);

  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: { name: 'MRM Demo Reviewer', passwordHash, isActive: true },
    create: {
      email: demoEmail,
      passwordHash,
      name: 'MRM Demo Reviewer',
      emailVerifiedAt: new Date(),
      isActive: true,
    },
  });

  const organization = await prisma.organization.upsert({
    where: { slug: 'mrm-demo' },
    update: { name: 'MRM Outreach Demo Workspace', isActive: true },
    create: {
      name: 'MRM Outreach Demo Workspace',
      slug: 'mrm-demo',
      isActive: true,
    },
  });

  await prisma.membership.upsert({
    where: {
      organizationId_userId: {
        organizationId: organization.id,
        userId: user.id,
      },
    },
    update: { role: UserRole.OWNER },
    create: {
      organizationId: organization.id,
      userId: user.id,
      role: UserRole.OWNER,
    },
  });

  // Also seed Developer Mahin admin account
  const mahinEmail = 'developermdmahin@gmail.com';
  const mahinPasswordHash = hashPassword('12345678Aa');
  const mahinUser = await prisma.user.upsert({
    where: { email: mahinEmail },
    update: { name: 'Developer Mahin', passwordHash: mahinPasswordHash, isActive: true },
    create: {
      email: mahinEmail,
      passwordHash: mahinPasswordHash,
      name: 'Developer Mahin',
      emailVerifiedAt: new Date(),
      isActive: true,
    },
  });

  await prisma.membership.upsert({
    where: {
      organizationId_userId: {
        organizationId: organization.id,
        userId: mahinUser.id,
      },
    },
    update: { role: UserRole.OWNER },
    create: {
      organizationId: organization.id,
      userId: mahinUser.id,
      role: UserRole.OWNER,
    },
  });

  // Upsert additional realistic team members for Round-Robin Lead Dispatch
  const teamSpecs: Array<{ email: string; name: string; role: UserRole }> = [
    { email: 'tania@mrminfotech.com', name: 'Tania Sultana', role: UserRole.MEMBER },
    { email: 'faisal@mrminfotech.com', name: 'Faisal Karim', role: UserRole.MEMBER },
    { email: 'sajid@mrminfotech.com', name: 'Sajid Ahmed', role: UserRole.VIEWER },
  ];
  for (const spec of teamSpecs) {
    const memberUser = await prisma.user.upsert({
      where: { email: spec.email },
      update: { name: spec.name, isActive: true },
      create: {
        email: spec.email,
        passwordHash,
        name: spec.name,
        emailVerifiedAt: new Date(),
        isActive: true,
      },
    });
    await prisma.membership.upsert({
      where: {
        organizationId_userId: {
          organizationId: organization.id,
          userId: memberUser.id,
        },
      },
      update: { role: spec.role },
      create: {
        organizationId: organization.id,
        userId: memberUser.id,
        role: spec.role,
      },
    });
  }

  const now = new Date();
  const checkedIso = now.toISOString();

  await withWorkspace(prisma, organization.id, async (tx) => {
    const savedLeads: Array<{ id: string; businessName: string; website: string | null; businessCategory: string | null }> = [];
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
      savedLeads.push({
        id: saved.id,
        businessName: saved.businessName,
        website: saved.website,
        businessCategory: saved.businessCategory,
      });
    }

    // 2. Seed Suppression Entries (persists even if lead is deleted)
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
    await tx.suppression.upsert({
      where: {
        organizationId_normalizedEmail: {
          organizationId: organization.id,
          normalizedEmail: 'bounce@oldclinic.example',
        },
      },
      update: {},
      create: {
        organizationId: organization.id,
        email: 'bounce@oldclinic.example',
        normalizedEmail: 'bounce@oldclinic.example',
        reason: SuppressionReason.HARD_BOUNCE,
        source: 'ses_webhook',
        details: '550 5.1.1 The email account does not exist',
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

    const existingTemplate2 = await tx.template.findFirst({
      where: {
        organizationId: organization.id,
        name: 'Sylhet Clinic & Pharmacy Audit',
      },
    });
    if (!existingTemplate2) {
      await tx.template.create({
        data: {
          organizationId: organization.id,
          createdById: user.id,
          name: 'Sylhet Clinic & Pharmacy Audit',
          headers: ['Business Name', 'Category', 'Website', 'Email', 'Phone', 'City'],
          columnMapping: {
            'Business Name': 'businessName',
            Category: 'businessCategory',
            Website: 'website',
            Email: 'businessEmail',
            Phone: 'businessPhone',
            City: 'city',
          },
          unsupportedColumns: [],
        },
      });
    }

    // 3b. Seed Email Templates (idempotent by name)
    const emailTemplates = [
      {
        name: 'Website Redesign Pitch',
        description: 'For local businesses with outdated or non-mobile websites',
        subjectTemplate: 'Quick mobile & booking improvement idea for {{businessName}}',
        bodyTemplate:
          'Hi {{businessName}} team,\n\nI reviewed your current site and noticed it lacks mobile viewport optimization and an online booking CTA. We can deliver a modern fast preview in 48 hours.\n\nBest,\nMRM InfoTech',
        tone: 'consultative',
      },
      {
        name: 'No-Website Local Business Intro',
        description: 'For active Facebook-only businesses without a dedicated site',
        subjectTemplate: 'Direct online orders & Google visibility for {{businessName}}',
        bodyTemplate:
          'Hello {{businessName}},\n\nI found your business on Google Maps in {{city}} and saw you currently rely only on Facebook. A lightweight landing page can capture direct search bookings.\n\nWarm regards,\nMRM InfoTech',
        tone: 'friendly',
      },
      {
        name: 'SEO & Mobile Speed Follow-up',
        description: 'Follow-up referencing Core Web Vitals and local SEO tags',
        subjectTemplate: 'Follow-up: {{businessName}} local search audit',
        bodyTemplate:
          'Hi team at {{businessName}},\n\nSharing a quick follow-up on the SEO metadata and HTTPS gaps we spotted. Happy to send over a 2-minute Loom walkthrough.\n\nBest,\nMRM InfoTech',
        tone: 'professional',
      },
    ];
    for (const tpl of emailTemplates) {
      const exists = await tx.emailTemplate.findFirst({
        where: { organizationId: organization.id, name: tpl.name },
      });
      if (!exists) {
        await tx.emailTemplate.create({
          data: { organizationId: organization.id, ...tpl },
        });
      }
    }

    // 3c. Seed 4 ServiceOfferings (idempotent by organizationId_slug)
    const serviceOfferings = [
      {
        name: 'Website Redesign',
        slug: 'website-redesign',
        category: 'Web Engineering',
        description: 'High-converting mobile-first Next.js websites with booking CTAs and SSL.',
        idealPainPoints: ['No mobile viewport', 'Slow load time', 'Outdated layout'],
        targetIndustries: ['Restaurant', 'Dental Clinic', 'Salon'],
        keywords: ['redesign', 'mobile', 'responsive', 'booking'],
        startingPrice: '$499',
        pitchAngle: 'Modern mobile-first rebuild in 7 days with built-in appointment capture.',
      },
      {
        name: 'Custom SaaS',
        slug: 'custom-saas',
        category: 'Software Development',
        description: 'Tailored multi-tenant web portals, CRM dashboards, and client booking systems.',
        idealPainPoints: ['Manual spreadsheets', 'Disconnected tools'],
        targetIndustries: ['Agency', 'Healthcare', 'Logistics'],
        keywords: ['saas', 'portal', 'dashboard', 'crm'],
        startingPrice: '$1,800',
        pitchAngle: 'Replace manual spreadsheet workflows with an automated client portal.',
      },
      {
        name: 'AI Automation',
        slug: 'ai-automation',
        category: 'AI & Workflows',
        description: 'Automated lead qualification, WhatsApp/email triage, and AI outreach agents.',
        idealPainPoints: ['Slow lead response', 'Manual outreach'],
        targetIndustries: ['Real Estate', 'Clinic', 'E-commerce'],
        keywords: ['ai', 'automation', 'chatbot', 'outreach'],
        startingPrice: '$750',
        pitchAngle: 'Qualify and follow up with inbound leads automatically 24/7.',
      },
      {
        name: 'Local SEO',
        slug: 'local-seo',
        category: 'Growth & Search',
        description: 'Google Business Profile optimization, schema markup, and local keyword ranking.',
        idealPainPoints: ['Missing meta tags', 'Low Google Maps visibility'],
        targetIndustries: ['Restaurant', 'Clinic', 'Retail'],
        keywords: ['seo', 'google maps', 'ranking', 'metadata'],
        startingPrice: '$350',
        pitchAngle: 'Rank in the top 3 Google Map Pack results in your city.',
      },
    ];
    for (const svc of serviceOfferings) {
      await tx.serviceOffering.upsert({
        where: { organizationId_slug: { organizationId: organization.id, slug: svc.slug } },
        update: {},
        create: { organizationId: organization.id, ...svc },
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
            performanceScore: 44,
            seoScore: 52,
            accessibilityScore: 68,
            bestPracticesScore: 71,
          },
        });
      }
    }

    // 4b. Seed WebsiteAudit + AiAnalysis for up to 4 leads
    for (const [idx, lead] of savedLeads.slice(0, 4).entries()) {
      let audit = await tx.websiteAudit.findFirst({
        where: { organizationId: organization.id, leadId: lead.id },
      });
      if (!audit) {
        const hasSite = Boolean(lead.website);
        audit = await tx.websiteAudit.create({
          data: {
            organizationId: organization.id,
            leadId: lead.id,
            url: lead.website ?? 'https://facebook.com/profile',
            llmProvider: 'gemini',
            llmModel: 'gemini-2.5-flash',
            cleanedContentSummary: hasSite
              ? `${lead.businessName} runs a basic web page with missing mobile viewport and slow asset delivery.`
              : `${lead.businessName} relies on social media with no dedicated booking website.`,
            findings: [
              {
                claim: hasSite ? 'Slow First Contentful Paint' : 'No dedicated business website',
                evidenceSnippet: hasSite ? 'Unoptimized hero assets > 2.8MB' : 'Only Facebook page linked',
                severity: 'high',
              },
              {
                claim: 'Missing structured local SEO schema',
                evidenceSnippet: 'No JSON-LD LocalBusiness schema found',
                severity: 'medium',
              },
            ],
            hasMobileViewport: idx % 2 === 1,
            hasHttps: hasSite ? (lead.website?.startsWith('https://') ?? false) : false,
            performanceScore: hasSite ? 48 + idx * 9 : 28,
            seoScore: hasSite ? 55 + idx * 7 : 34,
            accessibilityScore: 72,
            bestPracticesScore: 74,
          },
        });
      }

      const existingAnalysis = await tx.aiAnalysis.findFirst({
        where: { organizationId: organization.id, leadId: lead.id },
      });
      if (!existingAnalysis) {
        await tx.aiAnalysis.create({
          data: {
            organizationId: organization.id,
            leadId: lead.id,
            websiteAuditId: audit.id,
            status: AnalysisStatus.COMPLETED,
            provider: 'gemini',
            model: 'gemini-2.5-flash',
            inputHash: `seed-hash-${lead.id.slice(0, 8)}`,
            businessSummary: `${lead.businessName} (${lead.businessCategory ?? 'Local Business'}) shows strong local demand but misses online conversion funnels.`,
            identifiedProblems: ['Missing mobile booking CTA', 'Weak local SEO metadata'],
            suggestedServices: ['Website Redesign', 'Local SEO'],
            recommendedApproach: 'Offer a 48-hour homepage prototype focused on direct bookings.',
            confidenceScore: 0.88,
            priority: idx < 2 ? OpportunityPriority.HIGH : OpportunityPriority.MEDIUM,
          },
        });
      }
    }

    // 5. Seed Human-Reviewed Drafts (status DRAFT — never auto-sent)
    for (const [idx, lead] of savedLeads.slice(0, 4).entries()) {
      const existingDraft = await tx.draft.findFirst({
        where: { organizationId: organization.id, leadId: lead.id },
      });
      if (!existingDraft) {
        await tx.draft.create({
          data: {
            organizationId: organization.id,
            leadId: lead.id,
            llmProvider: 'gemini',
            llmModel: 'gemini-2.5-flash',
            subject:
              idx === 0 && lead.id === draftedLeadId
                ? 'Quick website idea for Dhanmondi Spice Kitchen'
                : `Quick growth & website idea for ${lead.businessName}`,
            bodyText: `Hi team at ${lead.businessName},\n\nI noticed a few quick wins for your online presence and local search visibility. Would you be open to a quick 5-minute preview?\n\nBest regards,\nMRM InfoTech`,
            status: idx === 1 ? DraftStatus.APPROVED : DraftStatus.DRAFT,
          },
        });
      }
    }

    // 5b. Seed SendingAccount + 2 Campaigns + 5 AuditLogs
    let sendingAccount = await tx.sendingAccount.findFirst({
      where: { organizationId: organization.id, fromEmail: 'outreach@mail.mrminfotech.com' },
    });
    if (!sendingAccount) {
      sendingAccount = await tx.sendingAccount.create({
        data: {
          organizationId: organization.id,
          provider: 'SES',
          displayName: 'MRM InfoTech Primary SES',
          fromName: 'Developer Mahin · MRM InfoTech',
          fromEmail: 'outreach@mail.mrminfotech.com',
          replyToEmail: 'developermdmahin@gmail.com',
          credentialsEncrypted: { mode: 'sandbox', region: 'ap-southeast-1' },
          isActive: true,
          dailyLimit: 200,
        },
      });
    }

    const campaignSpecs = [
      {
        name: 'Dhaka Restaurant No-Website Q1',
        description: 'Outreach to Dhanmondi & Banani restaurants operating without a booking website.',
        status: CampaignStatus.RUNNING,
        dailyLimit: 50,
        startedAt: now,
      },
      {
        name: 'Sylhet Healthcare Redesign',
        description: 'Clinics and dental studios needing mobile viewport + appointment CTAs.',
        status: CampaignStatus.PAUSED,
        dailyLimit: 35,
      },
    ];
    for (const c of campaignSpecs) {
      const exists = await tx.campaign.findFirst({
        where: { organizationId: organization.id, name: c.name },
      });
      if (!exists) {
        await tx.campaign.create({
          data: {
            organizationId: organization.id,
            sendingAccountId: sendingAccount.id,
            createdById: mahinUser.id,
            approvedById: mahinUser.id,
            approvedAt: now,
            ...c,
          },
        });
      }
    }

    const existingLogs = await tx.auditLog.count({
      where: { organizationId: organization.id },
    });
    if (existingLogs === 0) {
      const logEvents = [
        { action: 'LEAD_DISCOVERED', entityType: 'Lead', entityId: savedLeads[0]?.id ?? organization.id, metadata: { count: savedLeads.length, source: 'seed_demo' } },
        { action: 'WEBSITE_AUDITED', entityType: 'WebsiteAudit', entityId: auditedLeadId ?? organization.id, metadata: { provider: 'gemini', mobileViewport: false } },
        { action: 'DRAFT_GENERATED', entityType: 'Draft', entityId: draftedLeadId ?? organization.id, metadata: { model: 'gemini-2.5-flash' } },
        { action: 'CAMPAIGN_CREATED', entityType: 'Campaign', entityId: organization.id, metadata: { name: 'Dhaka Restaurant No-Website Q1' } },
        { action: 'WORKSPACE_SEEDED', entityType: 'Organization', entityId: organization.id, metadata: { workspace: 'mrm-demo' } },
      ];
      for (const evt of logEvents) {
        await tx.auditLog.create({
          data: {
            organizationId: organization.id,
            userId: mahinUser.id,
            ...evt,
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

  console.log('Demo seed complete:');
  console.log('  Workspace : mrm-demo');
  console.log(`  User      : ${demoEmail}`);
  console.log(`  Password  : ${demoPassword}`);
}

seedDemo()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('[SEED_DEMO_ERROR]', err);
    await prisma.$disconnect();
    process.exit(1);
  });
