import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import { CreateServiceOfferingDto, UpdateServiceOfferingDto } from './dto/service-offering.dto';

const DEFAULT_MRM_SERVICES = [
  {
    name: 'Modern Website Redesign & Speed Optimization',
    category: 'Web Development',
    description: 'Transform outdated, slow-loading, or non-mobile-responsive websites into high-converting, lightning-fast digital storefronts with modern SEO and mobile-first UX.',
    idealPainPoints: [
      'Website is not mobile responsive or looks dated',
      'Slow page load speeds (>3.5s)',
      'Missing SSL or modern security headers',
      'Poor Google Lighthouse / Core Web Vitals score',
      'No clear call-to-action or lead capture forms',
    ],
    targetIndustries: ['Local Services', 'Healthcare', 'Legal', 'Real Estate', 'Restaurants'],
    startingPrice: '$1,500',
    pitchAngle: 'We noticed your current site loads in over 4 seconds on mobile and lacks direct online booking—costing you valuable leads every week. We can modernize it in 10 days.',
  },
  {
    name: 'Custom SaaS & Cloud Web App Development',
    category: 'Custom Software',
    description: 'Bespoke web applications, client portals, internal management dashboards, and subscription-based SaaS platforms engineered with Next.js, NestJS, and Lakebase/PostgreSQL.',
    idealPainPoints: [
      'Managing business operations across chaotic spreadsheets',
      'Lack of client self-service portal or customer dashboard',
      'Manual repetitive billing or invoice collection',
      'Outgrown off-the-shelf software limitations',
    ],
    targetIndustries: ['Tech Startups', 'Logistics', 'Finance', 'Agencies', 'Education'],
    startingPrice: '$4,000',
    pitchAngle: 'Replace your spreadsheet chaos with a custom, branded client portal that saves your team 15+ hours weekly on admin work.',
  },
  {
    name: 'Autonomous AI & Workflow Automation',
    category: 'AI & Automation',
    description: 'Automate client onboarding, repetitive data syncs, CRM lead routing, AI customer support chat, and cold outreach using cutting-edge autonomous agents and API webhooks.',
    idealPainPoints: [
      'Slow response time to inbound inquiries (>1 hour)',
      'Manual copy-pasting of leads between email, CRM, and tools',
      'High operational payroll on repetitive administrative tasks',
    ],
    targetIndustries: ['E-Commerce', 'B2B Sales', 'Consulting', 'Real Estate', 'SaaS'],
    startingPrice: '$2,000',
    pitchAngle: 'Deploy autonomous AI workflows that instantly reply to every inbound inquiry 24/7, boosting your close rate by up to 40%.',
  },
  {
    name: 'B2B SEO & Organic Lead Generation',
    category: 'Digital Marketing',
    description: 'Dominate local Google Maps 3-pack and high-intent organic search queries through technical SEO audits, schema markup, and authoritative programmatic landing pages.',
    idealPainPoints: [
      'Ranking below competitors on Google Maps for local queries',
      'Missing meta descriptions, canonicals, or OpenGraph tags',
      'Zero keyword rankings for high-intent commercial terms',
    ],
    targetIndustries: ['Contractors', 'Home Services', 'Medical Clinics', 'Law Firms', 'B2B'],
    startingPrice: '$1,200/mo',
    pitchAngle: 'Your top competitor is capturing 70% of local Google searches in your city because your site lacks localized technical schema. We can fix that in 30 days.',
  },
  {
    name: 'Online Booking & E-Commerce Integration',
    category: 'E-Commerce',
    description: 'Seamless appointment scheduling, payment gateway integrations (Stripe, PayPal, SSLCommerz), and modern automated checkout pipelines.',
    idealPainPoints: [
      'Customers have to call or email to book appointments',
      'No online deposit or upfront payment collection mechanism',
      'High appointment no-show rates due to lack of SMS/email reminders',
    ],
    targetIndustries: ['Salons & Spas', 'Fitness & Gyms', 'Coaching', 'Automotive', 'Hospitality'],
    startingPrice: '$1,800',
    pitchAngle: 'Allow your clients to book appointments and pay deposits directly online 24/7, reducing no-shows with automated reminder sequences.',
  },
];

@Injectable()
export class ServiceOfferingsService {
  constructor(private readonly prisma: PrismaService) {}

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  async findAll(organizationId: string) {
    return this.prisma.serviceOffering.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, organizationId: string) {
    const service = await this.prisma.serviceOffering.findFirst({
      where: { id, organizationId },
    });
    if (!service) {
      throw new NotFoundException(`Service offering with ID ${id} not found`);
    }
    return service;
  }

  async create(organizationId: string, dto: CreateServiceOfferingDto) {
    const baseSlug = dto.slug ? this.slugify(dto.slug) : this.slugify(dto.name);
    const slug = `${baseSlug}-${Math.random().toString(36).substring(2, 6)}`;

    return this.prisma.serviceOffering.create({
      data: {
        organizationId,
        name: dto.name,
        slug,
        category: dto.category,
        description: dto.description,
        idealPainPoints: dto.idealPainPoints || [],
        targetIndustries: dto.targetIndustries || [],
        keywords: dto.keywords || [],
        startingPrice: dto.startingPrice,
        pitchAngle: dto.pitchAngle,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async update(id: string, organizationId: string, dto: UpdateServiceOfferingDto) {
    await this.findOne(id, organizationId);

    return this.prisma.serviceOffering.update({
      where: { id },
      data: {
        ...(dto.name ? { name: dto.name } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.description ? { description: dto.description } : {}),
        ...(dto.idealPainPoints ? { idealPainPoints: dto.idealPainPoints } : {}),
        ...(dto.targetIndustries ? { targetIndustries: dto.targetIndustries } : {}),
        ...(dto.keywords ? { keywords: dto.keywords } : {}),
        ...(dto.startingPrice !== undefined ? { startingPrice: dto.startingPrice } : {}),
        ...(dto.pitchAngle !== undefined ? { pitchAngle: dto.pitchAngle } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async delete(id: string, organizationId: string) {
    await this.findOne(id, organizationId);
    return this.prisma.serviceOffering.delete({
      where: { id },
    });
  }

  async seedDefaults(organizationId: string) {
    const created: any[] = [];
    for (const item of DEFAULT_MRM_SERVICES) {
      const baseSlug = this.slugify(item.name);
      const slug = `${baseSlug}-${Math.random().toString(36).substring(2, 6)}`;

      const service = await this.prisma.serviceOffering.create({
        data: {
          organizationId,
          name: item.name,
          slug,
          category: item.category,
          description: item.description,
          idealPainPoints: item.idealPainPoints,
          targetIndustries: item.targetIndustries,
          startingPrice: item.startingPrice,
          pitchAngle: item.pitchAngle,
          isActive: true,
        },
      });
      created.push(service);
    }
    return {
      message: `Successfully seeded ${created.length} MRM InfoTech core service offerings.`,
      services: created,
    };
  }
}
