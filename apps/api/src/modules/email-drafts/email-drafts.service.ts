import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateStudioDraftDto, SendTestEmailDto, RegenerateDraftDto } from './dto/email-draft.dto';
import { decryptPassword } from '../../common/utils/crypto.util';
import { renderEmailTemplate } from '../../common/utils/email-renderer.util';
import { generateInlineOutreachEmail } from '../../common/utils/inline-ai.util';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailDraftsService {
  private readonly logger = new Logger(EmailDraftsService.name);

  constructor(private readonly prisma: PrismaService) {}

  private async resolveOrgId(orgId?: string): Promise<string> {
    if (!orgId) {
      throw new BadRequestException('Organization context is required');
    }
    return orgId;
  }

  async findAll(orgId?: string, status?: string, search?: string) {
    const organizationId = await this.resolveOrgId(orgId);

    const where: any = { organizationId };

    if (status && status !== 'ALL') {
      where.status = status;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { subject: { contains: q, mode: 'insensitive' } },
        { toEmail: { contains: q, mode: 'insensitive' } },
        { lead: { businessName: { contains: q, mode: 'insensitive' } } },
      ];
    }

    return this.prisma.emailLog.findMany({
      where,
      include: {
        lead: {
          select: {
            id: true,
            businessName: true,
            businessEmail: true,
            website: true,
            location: true,
            businessCategory: true,
            problem: true,
            aiSummary: true,
            status: true,
            aiAnalyses: {
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
        campaign: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
  }

  async findOne(id: string, orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);
    const draft = await this.prisma.emailLog.findFirst({
      where: { id, organizationId },
      include: {
        lead: {
          include: {
            aiAnalyses: {
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
        campaign: true,
      },
    });

    if (!draft) {
      throw new NotFoundException(`Draft log with id ${id} not found`);
    }

    return draft;
  }

  async update(id: string, dto: UpdateStudioDraftDto, orgId?: string) {
    await this.findOne(id, orgId);

    const data: any = {};
    if (dto.subject !== undefined) data.subject = dto.subject;
    if (dto.body !== undefined) data.body = dto.body;
    if (dto.approvalStatus !== undefined) {
      data.metadata = { approvalStatus: dto.approvalStatus };
    }

    return this.prisma.emailLog.update({
      where: { id },
      data,
    });
  }

  async approve(id: string, orgId?: string) {
    const draft = await this.findOne(id, orgId);

    const existingMeta = (draft.metadata as any) || {};
    return this.prisma.emailLog.update({
      where: { id },
      data: {
        metadata: {
          ...existingMeta,
          approvalStatus: 'APPROVED',
          approvedAt: new Date().toISOString(),
        },
      },
    });
  }

  async reject(id: string, orgId?: string) {
    const draft = await this.findOne(id, orgId);

    const existingMeta = (draft.metadata as any) || {};
    return this.prisma.emailLog.update({
      where: { id },
      data: {
        metadata: {
          ...existingMeta,
          approvalStatus: 'REJECTED',
          rejectedAt: new Date().toISOString(),
        },
      },
    });
  }

  async regenerateWithAi(id: string, dto: RegenerateDraftDto, orgId?: string) {
    const draft = await this.findOne(id, orgId);

    if (!draft.lead) {
      throw new BadRequestException('Draft is not linked to a lead');
    }

    const generated = await generateInlineOutreachEmail({
      businessName: draft.lead.businessName,
      businessCategory: draft.lead.businessCategory,
      location: draft.lead.location,
      website: draft.lead.website,
      auditSummary: draft.lead.problem || draft.lead.aiSummary,
      aiPromptGuide: dto.customPromptGuide,
    });

    const subject = generated.subject || draft.subject;
    const body = generated.body || draft.body;

    const existingMeta = (draft.metadata as any) || {};

    return this.prisma.emailLog.update({
      where: { id },
      data: {
        subject,
        body,
        metadata: {
          ...existingMeta,
          approvalStatus: 'DRAFT', // Reset approval state for human review
          regeneratedAt: new Date().toISOString(),
        },
      },
    });
  }

  async generateForLead(leadId: string, orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);
    const lead = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.findFirst({
        where: { id: leadId, organizationId, deletedAt: null },
        include: { websiteAudits: { orderBy: { createdAt: 'desc' }, take: 1 } },
      }),
    );
    if (!lead) {
      throw new NotFoundException(`Lead "${leadId}" not found`);
    }

    const auditSummary =
      lead.websiteAudits?.[0]?.cleanedContentSummary || lead.aiSummary || undefined;
    const generated = await generateInlineOutreachEmail({
      businessName: lead.businessName,
      businessCategory: lead.businessCategory,
      location: lead.location || lead.city,
      website: lead.website,
      auditSummary,
    });

    const fromEmail =
      process.env.SMTP_USER || process.env.MAIL_USER || 'outreach@mrminfotech.com';
    const toEmail = lead.businessEmail || `pending-${lead.id.slice(0, 6)}@no-email.local`;

    return this.prisma.withWorkspace(organizationId, (tx) =>
      tx.emailLog.create({
        data: {
          organizationId,
          leadId: lead.id,
          fromEmail,
          toEmail,
          subject: generated.subject,
          body: generated.body,
          trackingId: crypto.randomUUID(),
          status: 'PENDING',
          metadata: {
            approvalStatus: 'DRAFT',
            generatedFromLead: true,
            provider: generated.provider,
            model: generated.model,
          },
        },
      }),
    );
  }

  async sendTestEmail(dto: SendTestEmailDto, orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);

    const smtp = await this.prisma.smtpAccount.findFirst({
      where: { id: dto.smtpAccountId, organizationId },
    });

    if (!smtp) {
      throw new NotFoundException('Selected SMTP sending account not found');
    }

    const plainPassword = decryptPassword(smtp.passwordEncrypted);

    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.username,
        pass: plainPassword,
      },
      tls: {
        rejectUnauthorized: false,
      },
    });

    let renderedSubject = `[TEST] ${dto.subject}`;
    let renderedBody = dto.body;

    if (dto.leadId) {
      const lead = await this.prisma.lead.findFirst({
        where: { id: dto.leadId, organizationId, deletedAt: null },
      });
      if (lead) {
        const leadVars: Record<string, string | null | undefined> = {
          businessName: lead.businessName,
          email: lead.businessEmail,
          location: lead.location,
          category: lead.businessCategory,
          problem: lead.problem,
          website: lead.website,
        };
        const rendered = renderEmailTemplate(dto.body, leadVars);
        renderedSubject = `[TEST] ${renderEmailTemplate(dto.subject, leadVars).text}`;
        renderedBody = rendered.html;
      }
    }

    await transporter.sendMail({
      from: `"${smtp.displayName || smtp.fromName || 'MRM Outreach'}" <${smtp.fromEmail}>`,
      to: dto.toEmail,
      subject: renderedSubject,
      html: renderedBody,
    });

    return {
      success: true,
      sentTo: dto.toEmail,
      subject: renderedSubject,
    };
  }
}
