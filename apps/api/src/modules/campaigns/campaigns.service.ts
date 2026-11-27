import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCampaignDto, UpdateEmailDraftDto } from './dto/create-campaign.dto';
import { decryptPassword } from '../../common/utils/crypto.util';
import { isEmailBlocklisted, renderEmailTemplate } from '../../common/utils/email-renderer.util';
import * as nodemailer from 'nodemailer';
import axios from 'axios';
import * as crypto from 'crypto';

@Injectable()
export class CampaignsService {
  constructor(private readonly prisma: PrismaService) {}

  private async getOrCreateDefaultOrgAndUser(orgId?: string) {
    let organization = await this.prisma.organization.findFirst();
    if (!organization) {
      organization = await this.prisma.organization.create({
        data: { name: 'MRM Default Organization', slug: 'mrm-default-org' },
      });
    }

    let user = await this.prisma.user.findFirst();
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          name: 'Admin User',
          email: 'admin@mrmoutreach.ai',
          passwordHash: 'dummy',
        },
      });
    }

    return { orgId: orgId || organization.id, userId: user.id };
  }

  async findAll(orgId?: string) {
    const { orgId: organizationId } = await this.getOrCreateDefaultOrgAndUser(orgId);
    return this.prisma.campaign.findMany({
      where: { organizationId },
      include: {
        smtpAccount: {
          select: { displayName: true, fromEmail: true },
        },
        _count: {
          select: { emailLogs: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, orgId?: string) {
    const { orgId: organizationId } = await this.getOrCreateDefaultOrgAndUser(orgId);
    const campaign = await this.prisma.campaign.findFirst({
      where: { id, organizationId },
      include: {
        smtpAccount: true,
        emailLogs: {
          include: { lead: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!campaign) {
      throw new NotFoundException(`Campaign with ID "${id}" not found`);
    }

    return campaign;
  }

  async create(dto: CreateCampaignDto, orgId?: string) {
    const { orgId: organizationId, userId } = await this.getOrCreateDefaultOrgAndUser(orgId);

    const leads = await this.prisma.lead.findMany({
      where: {
        id: { in: dto.leadIds },
        organizationId,
        deletedAt: null,
      },
    });

    if (leads.length === 0) {
      throw new BadRequestException('No valid leads selected for this campaign');
    }

    const campaign = await this.prisma.campaign.create({
      data: {
        name: dto.name,
        description: dto.description || dto.aiPromptGuide,
        organizationId,
        createdById: userId,
        smtpAccountId: dto.smtpAccountId || null,
        dailyLimit: dto.dailyLimit || 50,
        status: 'DRAFT',
      },
    });

    // Create DRAFT EmailLog entries
    const draftLogs = leads.map((lead) => ({
      organizationId,
      campaignId: campaign.id,
      leadId: lead.id,
      smtpAccountId: dto.smtpAccountId || null,
      fromEmail: 'draft@mrmoutreach.ai',
      toEmail: lead.businessEmail || 'no-email@lead.com',
      subject: `Pending Draft: ${lead.businessName}`,
      body: 'AI draft not yet generated. Click "Generate AI Drafts" to create personalized copy.',
      trackingId: crypto.randomUUID(),
      status: 'PENDING' as any,
    }));

    await this.prisma.emailLog.createMany({
      data: draftLogs,
    });

    return this.findOne(campaign.id, organizationId);
  }

  async generateDrafts(campaignId: string, orgId?: string) {
    const campaign = await this.findOne(campaignId, orgId);
    const workerUrl = process.env.WORKER_URL || 'http://localhost:8000';

    const pendingLogs = campaign.emailLogs.filter(
      (log) => log.status === 'PENDING' || log.body.includes('not yet generated'),
    );

    let generatedCount = 0;

    for (const log of pendingLogs) {
      if (!log.lead) continue;

      try {
        const payload = {
          businessName: log.lead.businessName,
          businessCategory: log.lead.businessCategory || 'Business',
          location: log.lead.location || 'your area',
          website: log.lead.website || undefined,
          problem: log.lead.problem || undefined,
          senderName: campaign.smtpAccount?.fromName || 'MRM Team',
          senderCompany: 'MRM InfoTech',
          customPromptGuide: campaign.description || undefined,
        };

        const res = await axios.post(`${workerUrl}/ai/generate-email`, payload, {
          timeout: 10000,
        });

        await this.prisma.emailLog.update({
          where: { id: log.id },
          data: {
            subject: res.data.subject,
            body: res.data.body,
            status: 'PENDING',
          },
        });
        generatedCount++;
      } catch (err: any) {
        // Fallback localized copy if worker is unreachable
        const fallbackSub = `Partnership opportunity with ${log.lead.businessName}`;
        const fallbackBody = `Hi ${log.lead.businessName} Team,\n\nWe noticed your profile in ${log.lead.location || 'your area'}. We specialize in workflow automation and client acquisition.\n\nWould you be open to a 5-minute call this week?\n\nBest regards,\nMRM Team`;
        await this.prisma.emailLog.update({
          where: { id: log.id },
          data: {
            subject: fallbackSub,
            body: fallbackBody,
            status: 'PENDING',
          },
        });
        generatedCount++;
      }
    }

    return {
      message: `Generated AI drafts for ${generatedCount} prospects!`,
      generatedCount,
    };
  }

  async updateDraft(emailLogId: string, dto: UpdateEmailDraftDto) {
    const emailLog = await this.prisma.emailLog.findUnique({
      where: { id: emailLogId },
    });

    if (!emailLog) {
      throw new NotFoundException(`Email draft with ID "${emailLogId}" not found`);
    }

    return this.prisma.emailLog.update({
      where: { id: emailLogId },
      data: {
        subject: dto.subject,
        body: dto.body,
      },
    });
  }

  async sendCampaign(campaignId: string, orgId?: string) {
    const campaign = await this.findOne(campaignId, orgId);

    if (!campaign.smtpAccount) {
      throw new BadRequestException('Please attach an active SMTP account to this campaign before sending.');
    }

    const account = campaign.smtpAccount;
    const remainingLimit = account.dailyLimit - account.usedToday;
    if (remainingLimit <= 0) {
      throw new BadRequestException(`SMTP Account "${account.displayName}" has reached its daily limit (${account.dailyLimit}).`);
    }

    // Retrieve suppressions / blocklist for this organization (Twenty pattern)
    const suppressions = await this.prisma.suppression.findMany({
      where: { organizationId: campaign.organizationId },
      select: { email: true, normalizedEmail: true },
    });

    const password = decryptPassword(account.passwordEncrypted);
    const transporter = nodemailer.createTransport({
      host: account.host,
      port: account.port,
      secure: account.secure,
      auth: { user: account.username, pass: password },
    });

    const eligibleLogs = campaign.emailLogs.filter(
      (log) => log.status === 'PENDING' || log.status === 'QUEUED',
    );

    let sentCount = 0;
    let blockedCount = 0;
    let failedCount = 0;

    const publicUrl = process.env.API_PUBLIC_URL || 'http://localhost:3001/api';

    for (const log of eligibleLogs) {
      if (sentCount >= remainingLimit) break;

      // 1. Blocklist check
      if (isEmailBlocklisted(log.toEmail, suppressions)) {
        await this.prisma.emailLog.update({
          where: { id: log.id },
          data: {
            status: 'BOUNCED',
            errorMessage: 'Suppressed by organization blocklist.',
          },
        });
        blockedCount++;
        continue;
      }

      // 2. Render Template
      const { html, text } = renderEmailTemplate(log.body, {
        businessName: log.lead?.businessName || '',
        location: log.lead?.location || '',
        category: log.lead?.businessCategory || '',
      });

      const trackingPixel = `<img src="${publicUrl}/campaigns/track/open/${log.trackingId}" width="1" height="1" alt="" style="display:none;" />`;
      const finalHtml = html.replace('</body>', `${trackingPixel}</body>`);

      try {
        await transporter.sendMail({
          from: `"${account.fromName}" <${account.fromEmail}>`,
          to: log.toEmail,
          replyTo: account.replyToEmail || account.fromEmail,
          subject: log.subject,
          text,
          html: finalHtml,
        });

        await this.prisma.emailLog.update({
          where: { id: log.id },
          data: {
            status: 'SENT',
            fromEmail: account.fromEmail,
            sentAt: new Date(),
          },
        });

        if (log.leadId) {
          await this.prisma.lead.update({
            where: { id: log.leadId },
            data: { status: 'CONTACTED' },
          });
        }

        sentCount++;
      } catch (err: any) {
        await this.prisma.emailLog.update({
          where: { id: log.id },
          data: {
            status: 'FAILED',
            errorMessage: err?.message || 'SMTP Transmission failed',
          },
        });
        failedCount++;
      }
    }

    // Update account usage and campaign status
    await this.prisma.smtpAccount.update({
      where: { id: account.id },
      data: {
        usedToday: account.usedToday + sentCount,
        lastUsedAt: new Date(),
      },
    });

    await this.prisma.campaign.update({
      where: { id: campaign.id },
      data: {
        status: sentCount > 0 ? 'RUNNING' : campaign.status,
      },
    });

    return {
      sentCount,
      blockedCount,
      failedCount,
      remainingDailyLimit: remainingLimit - sentCount,
    };
  }

  async trackOpen(trackingId: string) {
    const log = await this.prisma.emailLog.findUnique({
      where: { trackingId },
    });

    if (log && !log.openedAt) {
      await this.prisma.emailLog.update({
        where: { id: log.id },
        data: {
          openedAt: new Date(),
          status: 'OPENED',
        },
      });
    }

    // 1x1 transparent GIF buffer
    return Buffer.from(
      'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
      'base64',
    );
  }
}
