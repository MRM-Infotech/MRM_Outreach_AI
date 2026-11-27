import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateEmailTemplateDto, UpdateEmailTemplateDto } from './dto/email-template.dto';

@Injectable()
export class EmailTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveOrgId(orgId?: string): Promise<string> {
    if (orgId) return orgId;
    let org = await this.prisma.organization.findFirst();
    if (!org) {
      org = await this.prisma.organization.create({
        data: { name: 'MRM Default Organization', slug: 'mrm-default-org' },
      });
    }
    return org.id;
  }

  private extractVariables(text: string): string[] {
    const matches = text.match(/\{\{([a-zA-Z0-9_]+)\}\}/g) || [];
    return Array.from(new Set(matches.map((m) => m.replace(/[{}]/g, ''))));
  }

  async findAll(orgId?: string, search?: string, category?: string) {
    const organizationId = await this.resolveOrgId(orgId);

    const where: any = { organizationId };

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { subjectTemplate: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (category && category !== 'ALL') {
      where.tone = category;
    }

    const templates = await this.prisma.emailTemplate.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
    });

    return templates.map((t) => ({
      ...t,
      subject: t.subjectTemplate,
      body: t.bodyTemplate,
      category: t.tone || 'general',
      variables: Array.from(
        new Set([
          ...this.extractVariables(t.subjectTemplate),
          ...this.extractVariables(t.bodyTemplate),
        ])
      ),
    }));
  }

  async findOne(id: string, orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);
    const template = await this.prisma.emailTemplate.findFirst({
      where: { id, organizationId },
    });

    if (!template) {
      throw new NotFoundException(`Template with id ${id} not found`);
    }

    return {
      ...template,
      subject: template.subjectTemplate,
      body: template.bodyTemplate,
      category: template.tone || 'general',
      variables: Array.from(
        new Set([
          ...this.extractVariables(template.subjectTemplate),
          ...this.extractVariables(template.bodyTemplate),
        ])
      ),
    };
  }

  async create(dto: CreateEmailTemplateDto, orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);

    const created = await this.prisma.emailTemplate.create({
      data: {
        organizationId,
        name: dto.name.trim(),
        tone: dto.category || 'general',
        subjectTemplate: dto.subject,
        bodyTemplate: dto.body,
        isActive: dto.isActive !== undefined ? dto.isActive : true,
      },
    });

    return {
      ...created,
      subject: created.subjectTemplate,
      body: created.bodyTemplate,
      category: created.tone || 'general',
      variables: Array.from(
        new Set([
          ...this.extractVariables(created.subjectTemplate),
          ...this.extractVariables(created.bodyTemplate),
        ])
      ),
    };
  }

  async update(id: string, dto: UpdateEmailTemplateDto, orgId?: string) {
    await this.findOne(id, orgId);

    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.category !== undefined) data.tone = dto.category;
    if (dto.subject !== undefined) data.subjectTemplate = dto.subject;
    if (dto.body !== undefined) data.bodyTemplate = dto.body;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    const updated = await this.prisma.emailTemplate.update({
      where: { id },
      data,
    });

    return {
      ...updated,
      subject: updated.subjectTemplate,
      body: updated.bodyTemplate,
      category: updated.tone || 'general',
      variables: Array.from(
        new Set([
          ...this.extractVariables(updated.subjectTemplate),
          ...this.extractVariables(updated.bodyTemplate),
        ])
      ),
    };
  }

  async duplicate(id: string, orgId?: string) {
    const original = await this.findOne(id, orgId);
    const organizationId = await this.resolveOrgId(orgId);

    const cloned = await this.prisma.emailTemplate.create({
      data: {
        organizationId,
        name: `${original.name} (Copy)`,
        tone: original.tone,
        subjectTemplate: original.subjectTemplate,
        bodyTemplate: original.bodyTemplate,
        isActive: original.isActive,
      },
    });

    return {
      ...cloned,
      subject: cloned.subjectTemplate,
      body: cloned.bodyTemplate,
      category: cloned.tone || 'general',
    };
  }

  async remove(id: string, orgId?: string) {
    await this.findOne(id, orgId);
    return this.prisma.emailTemplate.delete({
      where: { id },
    });
  }

  async seedStarters(orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);

    const starters = [
      {
        name: 'Website Audit & Booking Conversion Pitch',
        tone: 'outreach',
        subjectTemplate: 'Quick UX & client booking idea for {{businessName}} in {{location}}',
        bodyTemplate: `<p>Hi {{businessName}} team,</p>
<p>I was researching reputable {{category}} providers in {{location}} and took a close look at your website.</p>
<p>Your team does solid work, but I noticed a key opportunity: <strong>{{problem}}</strong>. Modern clients expect an instant, frictionless way to schedule and book directly from their phone.</p>
<p>At MRM InfoTech, we recently built an automated client capture funnel that lifted inbound inquiries by 42% for a partner in your space.</p>
<p>Would you be open to a 5-minute video walkthrough showcasing the mockup we prepared for {{businessName}}?</p>
<p>Best regards,<br/>Mahin Muhibur<br/>MRM InfoTech Ltd.</p>`,
      },
      {
        name: 'No-Website Digital Presence Launch',
        tone: 'opportunity',
        subjectTemplate: 'Digital presence inquiry for {{businessName}} ({{location}})',
        bodyTemplate: `<p>Hello {{businessName}} team,</p>
<p>I came across your business listing while searching for trusted {{category}} services around {{location}}.</p>
<p>I couldn't locate your official modern web portal. Over 80% of local customers look up websites before booking, making this a prime revenue opportunity for {{businessName}}.</p>
<p>We build ultra-fast, mobile-ready websites with online scheduling and Google Search optimization delivered within 7 business days.</p>
<p>Are you open to seeing a free live preview of what your official portal could look like this week?</p>
<p>Cheers,<br/>Mahin Muhibur<br/>MRM InfoTech Ltd.</p>`,
      },
      {
        name: '3-Day Gentle Follow-Up',
        tone: 'follow-up',
        subjectTemplate: 'Re: Idea for {{businessName}}',
        bodyTemplate: `<p>Hi {{businessName}} team,</p>
<p>Following up briefly on my earlier note regarding <strong>{{problem}}</strong>.</p>
<p>I understand you're busy running operations in {{location}}. If you'd like to review the 3 quick improvements we identified for {{businessName}}, feel free to reply or grab 10 minutes on my calendar.</p>
<p>No pressure at all—wishing you continued success this month!</p>
<p>Best,<br/>Mahin Muhibur</p>`,
      },
    ];

    const results = [];
    for (const s of starters) {
      const created = await this.prisma.emailTemplate.create({
        data: {
          organizationId,
          name: s.name,
          tone: s.tone,
          subjectTemplate: s.subjectTemplate,
          bodyTemplate: s.bodyTemplate,
          isActive: true,
        },
      });
      results.push(created);
    }

    return results;
  }
}
