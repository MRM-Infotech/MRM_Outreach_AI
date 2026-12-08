import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import axios from 'axios';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { SuppressionsService } from '../suppressions/suppressions.service';
import { SesProvider } from '../../integrations/email/ses.provider';
import { CreateCampaignDto, UpdateEmailDraftDto } from './dto/create-campaign.dto';
import { decryptPassword } from '../../common/utils/crypto.util';
import {
  appendUnsubscribeFooter,
  isEmailBlocklisted,
  renderEmailTemplate,
} from '../../common/utils/email-renderer.util';
import { getWorkerHeaders, getWorkerUrl } from '../../common/utils/worker-client.util';
import { normalizeEmail } from '../leads/utils/csv-parser.util';

@Injectable()
export class CampaignsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    private readonly suppressionsService: SuppressionsService,
    private readonly sesProvider: SesProvider,
  ) {}

  private requireOrgId(orgId?: string): string {
    if (!orgId) {
      throw new BadRequestException('Organization context is required');
    }
    return orgId;
  }

  async findAll(orgId?: string) {
    const organizationId = this.requireOrgId(orgId);
    return this.prisma.withWorkspace(organizationId, (tx) =>
      tx.campaign.findMany({
        where: { organizationId },
        include: {
          smtpAccount: {
            select: { displayName: true, fromEmail: true },
          },
          sendingAccount: {
            select: { displayName: true, fromEmail: true, provider: true },
          },
          _count: {
            select: { emailLogs: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  private readonly safeSmtpSelect = {
    id: true,
    displayName: true,
    fromName: true,
    fromEmail: true,
    replyToEmail: true,
    host: true,
    port: true,
    secure: true,
    dailyLimit: true,
    usedToday: true,
    isActive: true,
  } as const;

  private readonly safeSendingAccountSelect = {
    id: true,
    displayName: true,
    fromName: true,
    fromEmail: true,
    replyToEmail: true,
    provider: true,
    dailyLimit: true,
    usedToday: true,
    isActive: true,
  } as const;

  async findOne(id: string, orgId?: string) {
    const organizationId = this.requireOrgId(orgId);
    const campaign = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.campaign.findFirst({
        where: { id, organizationId },
        include: {
          smtpAccount: { select: this.safeSmtpSelect },
          sendingAccount: { select: this.safeSendingAccountSelect },
          recipients: true,
          emailLogs: {
            include: { lead: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      }),
    );

    if (!campaign) {
      throw new NotFoundException(`Campaign with ID "${id}" not found`);
    }

    const logs = campaign.emailLogs ?? [];
    const sentCount = logs.filter((l) => ['SENT', 'DELIVERED', 'OPENED', 'CLICKED', 'REPLIED'].includes(String(l.status))).length;
    const deliveredCount = logs.filter((l) => ['DELIVERED', 'OPENED', 'CLICKED', 'REPLIED'].includes(String(l.status))).length;
    const hardBounceCount = logs.filter((l) => String(l.status) === 'BOUNCED').length;
    const complaintCount = logs.filter((l) => String(l.status) === 'COMPLAINED').length;
    const unsubscribeCount = logs.filter((l) => String(l.status) === 'UNSUBSCRIBED').length;
    const events = logs.map((l) => ({
      id: l.id,
      email: l.lead?.businessEmail ?? '',
      status: l.status,
      timestamp: (l.sentAt ?? l.updatedAt ?? l.createdAt ?? new Date()).toISOString(),
    }));

    return {
      ...campaign,
      sentCount,
      deliveredCount,
      hardBounceCount,
      complaintCount,
      unsubscribeCount,
      events,
    };
  }

  async setCampaignStatus(id: string, status: 'PAUSED' | 'RUNNING', orgId?: string, userId?: string) {
    const organizationId = this.requireOrgId(orgId);
    const updated = await this.prisma.withWorkspace(organizationId, async (tx) => {
      const existing = await tx.campaign.findFirst({
        where: { id, organizationId },
        select: { id: true },
      });
      if (!existing) throw new NotFoundException(`Campaign with ID "${id}" not found`);
      return tx.campaign.update({
        where: { id: existing.id },
        data: { status },
      });
    });

    await this.auditLogs.record({
      organizationId,
      userId,
      action: `CAMPAIGN_${status}`,
      entityType: 'Campaign',
      entityId: id,
    });

    return updated;
  }

  private async findOneForDispatch(id: string, orgId?: string) {
    const organizationId = this.requireOrgId(orgId);
    const campaign = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.campaign.findFirst({
        where: { id, organizationId },
        include: {
          smtpAccount: true,
          sendingAccount: true,
          recipients: true,
          emailLogs: {
            include: { lead: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      }),
    );

    if (!campaign) {
      throw new NotFoundException(`Campaign with ID "${id}" not found`);
    }

    return campaign;
  }

  async create(dto: CreateCampaignDto, orgId?: string, userId?: string) {
    const organizationId = this.requireOrgId(orgId);
    if (!userId) {
      throw new BadRequestException('Authenticated user context is required');
    }

    const campaignId = await this.prisma.withWorkspace(organizationId, async (tx) => {
      const leads = await tx.lead.findMany({
        where: {
          id: { in: dto.leadIds },
          organizationId,
          deletedAt: null,
        },
      });

      if (leads.length === 0) {
        throw new BadRequestException('No valid leads selected for this campaign');
      }

      if (dto.smtpAccountId) {
        const smtp = await tx.smtpAccount.findFirst({
          where: { id: dto.smtpAccountId, organizationId },
          select: { id: true },
        });
        if (!smtp) {
          throw new NotFoundException('Selected SMTP account not found');
        }
      }

      const campaign = await tx.campaign.create({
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
        status: 'PENDING' as const,
      }));

      await tx.emailLog.createMany({
        data: draftLogs,
      });

      const recipientRows = leads
        .map((lead) => {
          const clean = normalizeEmail(lead.businessEmail ?? undefined);
          if (!clean) return null;
          return {
            organizationId,
            campaignId: campaign.id,
            leadId: lead.id,
            email: clean,
            normalizedEmail: clean,
            status: 'PENDING' as const,
          };
        })
        .filter((r): r is NonNullable<typeof r> => r !== null);

      if (recipientRows.length > 0) {
        await tx.campaignRecipient.createMany({
          data: recipientRows,
          skipDuplicates: true,
        });
      }

      return campaign.id;
    });

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'CAMPAIGN_CREATED',
      entityType: 'Campaign',
      entityId: campaignId,
      metadata: { name: dto.name, leadCount: dto.leadIds.length },
    });

    return this.findOne(campaignId, organizationId);
  }

  async generateDrafts(campaignId: string, orgId?: string) {
    const campaign = await this.findOne(campaignId, orgId);
    const workerUrl = getWorkerUrl();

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
          headers: getWorkerHeaders(),
        });

        await this.prisma.withWorkspace(campaign.organizationId, (tx) =>
          tx.emailLog.updateMany({
            where: { id: log.id, organizationId: campaign.organizationId },
            data: {
              subject: res.data.subject,
              body: res.data.body,
              status: 'PENDING',
            },
          }),
        );
        generatedCount++;
      } catch {
        const fallbackSub = `Partnership opportunity with ${log.lead.businessName}`;
        const fallbackBody = `Hi ${log.lead.businessName} Team,\n\nWe noticed your profile in ${log.lead.location || 'your area'}. We specialize in workflow automation and client acquisition.\n\nWould you be open to a 5-minute call this week?\n\nBest regards,\nMRM Team`;
        await this.prisma.withWorkspace(campaign.organizationId, (tx) =>
          tx.emailLog.updateMany({
            where: { id: log.id, organizationId: campaign.organizationId },
            data: {
              subject: fallbackSub,
              body: fallbackBody,
              status: 'PENDING',
            },
          }),
        );
        generatedCount++;
      }
    }

    return {
      message: `Generated AI drafts for ${generatedCount} prospects!`,
      generatedCount,
    };
  }

  async updateDraft(emailLogId: string, dto: UpdateEmailDraftDto, orgId?: string) {
    const organizationId = this.requireOrgId(orgId);
    return this.prisma.withWorkspace(organizationId, async (tx) => {
      const emailLog = await tx.emailLog.findFirst({
        where: { id: emailLogId, organizationId },
      });

      if (!emailLog) {
        throw new NotFoundException(`Email draft with ID "${emailLogId}" not found`);
      }

      return tx.emailLog.update({
        where: { id: emailLogId },
        data: {
          subject: dto.subject,
          body: dto.body,
        },
      });
    });
  }

  async sendCampaign(campaignId: string, orgId?: string, userId?: string) {
    const campaign = await this.findOneForDispatch(campaignId, orgId);
    const organizationId = campaign.organizationId;
    const useSes = Boolean(campaign.sendingAccount) || (!campaign.smtpAccount && this.sesProvider.isConfigured());

    if (!campaign.smtpAccount && !useSes) {
      throw new BadRequestException(
        'Please attach an active SMTP or Sending Account to this campaign before sending.',
      );
    }

    let remainingLimit = campaign.dailyLimit;
    let transporter: nodemailer.Transporter | null = null;
    let fromEmail =
      campaign.sendingAccount?.fromEmail ||
      process.env.AWS_SES_FROM_EMAIL ||
      'noreply@mrmoutreach.ai';
    let fromName = campaign.sendingAccount?.fromName || 'MRM Outreach';
    let replyToEmail = campaign.sendingAccount?.replyToEmail || fromEmail;

    if (campaign.smtpAccount) {
      const account = campaign.smtpAccount;
      remainingLimit = account.dailyLimit - account.usedToday;
      if (remainingLimit <= 0) {
        throw new BadRequestException(
          `SMTP Account "${account.displayName}" has reached its daily limit (${account.dailyLimit}).`,
        );
      }

      fromEmail = account.fromEmail;
      fromName = account.fromName;
      replyToEmail = account.replyToEmail || account.fromEmail;

      const password = decryptPassword(account.passwordEncrypted);
      transporter = nodemailer.createTransport({
        host: account.host,
        port: account.port,
        secure: account.secure,
        auth: { user: account.username, pass: password },
      });
    }

    const eligibleLogs = campaign.emailLogs.filter(
      (log) => log.status === 'PENDING' || log.status === 'QUEUED',
    );

    let sentCount = 0;
    let blockedCount = 0;
    let failedCount = 0;

    const publicUrl = process.env.API_PUBLIC_URL || 'http://localhost:3001/api';

    for (const log of eligibleLogs) {
      if (sentCount >= remainingLimit) break;

      const normalizedTo = normalizeEmail(log.toEmail);
      const matchingRecipient = normalizedTo
        ? campaign.recipients.find((r) => r.normalizedEmail === normalizedTo)
        : undefined;

      // 1. Pre-send suppression check inside workspace RLS transaction
      const isSuppressed = await this.prisma.withWorkspace(organizationId, async (tx) => {
        const suppressions = await tx.suppression.findMany({
          where: { organizationId },
          select: { email: true, normalizedEmail: true },
        });

        const blocked =
          !normalizedTo ||
          normalizedTo === 'no-email@lead.com' ||
          isEmailBlocklisted(normalizedTo, suppressions);

        if (blocked) {
          await tx.emailLog.updateMany({
            where: { id: log.id, organizationId },
            data: {
              status: 'BOUNCED',
              errorMessage: 'Suppressed by organization blocklist.',
            },
          });

          if (matchingRecipient) {
            await tx.campaignRecipient.updateMany({
              where: { id: matchingRecipient.id, organizationId },
              data: {
                status: 'SUPPRESSED',
                lastError: 'Suppressed by organization blocklist.',
              },
            });

            if (campaign.sendingAccountId) {
              await tx.emailMessage.create({
                data: {
                  organizationId,
                  campaignRecipientId: matchingRecipient.id,
                  sendingAccountId: campaign.sendingAccountId,
                  provider: campaign.sendingAccount?.provider || 'SES',
                  subject: log.subject,
                  status: 'SUPPRESSED',
                  errorMessage: 'Suppressed by organization blocklist.',
                },
              });
            }
          }
        }

        return blocked;
      });

      if (isSuppressed) {
        blockedCount++;
        continue;
      }

      // 2. Generate opaque unsubscribe token (SHA-256 hash stored in DB)
      const { unsubscribeUrl } = await this.suppressionsService.createUnsubscribeToken(
        organizationId,
        log.toEmail,
      );

      // 3. Render escaped email template + unsubscribe footer + tracking pixel
      const rendered = renderEmailTemplate(log.body, {
        businessName: log.lead?.businessName || '',
        location: log.lead?.location || '',
        category: log.lead?.businessCategory || '',
      });
      const withUnsub = appendUnsubscribeFooter(rendered.html, rendered.text, unsubscribeUrl);
      const trackingPixel = `<img src="${publicUrl}/campaigns/track/open/${log.trackingId}" width="1" height="1" alt="" style="display:none;" />`;
      const finalHtml = withUnsub.html.replace('</body>', `${trackingPixel}</body>`);

      const complianceHeaders = {
        'List-Unsubscribe': `<${unsubscribeUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      };

      try {
        let providerMessageId: string | undefined;

        if (useSes || !transporter) {
          const sesResult = await this.sesProvider.sendEmail({
            from: fromEmail,
            fromName,
            to: log.toEmail,
            replyTo: replyToEmail,
            subject: log.subject,
            text: withUnsub.text,
            html: finalHtml,
            headers: complianceHeaders,
          });
          if (!sesResult.success) {
            throw new Error(sesResult.error || 'SES delivery failed');
          }
          providerMessageId = sesResult.messageId;
        } else {
          const info = await transporter.sendMail({
            from: `"${fromName}" <${fromEmail}>`,
            to: log.toEmail,
            replyTo: replyToEmail,
            subject: log.subject,
            text: withUnsub.text,
            html: finalHtml,
            headers: complianceHeaders,
          });
          providerMessageId = info?.messageId;
        }

        await this.prisma.withWorkspace(organizationId, async (tx) => {
          await tx.emailLog.updateMany({
            where: { id: log.id, organizationId },
            data: {
              status: 'SENT',
              fromEmail,
              sentAt: new Date(),
            },
          });

          if (matchingRecipient) {
            await tx.campaignRecipient.updateMany({
              where: { id: matchingRecipient.id, organizationId },
              data: {
                status: 'SENT',
                sentAt: new Date(),
              },
            });

            if (campaign.sendingAccountId) {
              await tx.emailMessage.create({
                data: {
                  organizationId,
                  campaignRecipientId: matchingRecipient.id,
                  sendingAccountId: campaign.sendingAccountId,
                  provider: campaign.sendingAccount?.provider || 'SES',
                  providerMessageId: providerMessageId || null,
                  subject: log.subject,
                  status: 'SENT',
                  sentAt: new Date(),
                },
              });
            }
          }

          if (log.leadId) {
            await tx.lead.updateMany({
              where: { id: log.leadId, organizationId },
              data: { status: 'CONTACTED' },
            });
          }
        });

        sentCount++;
      } catch {
        await this.prisma.withWorkspace(organizationId, async (tx) => {
          await tx.emailLog.updateMany({
            where: { id: log.id, organizationId },
            data: {
              status: 'FAILED',
              errorMessage: 'Email transmission failed',
            },
          });

          if (matchingRecipient) {
            await tx.campaignRecipient.updateMany({
              where: { id: matchingRecipient.id, organizationId },
              data: {
                status: 'FAILED',
                lastError: 'Email transmission failed',
              },
            });
          }
        });
        failedCount++;
      }
    }

    await this.prisma.withWorkspace(organizationId, async (tx) => {
      if (campaign.smtpAccount && sentCount > 0) {
        await tx.smtpAccount.updateMany({
          where: { id: campaign.smtpAccount.id, organizationId },
          data: {
            usedToday: { increment: sentCount },
            lastUsedAt: new Date(),
          },
        });
      }

      await tx.campaign.updateMany({
        where: { id: campaign.id, organizationId },
        data: {
          status: sentCount > 0 ? 'RUNNING' : campaign.status,
          startedAt: sentCount > 0 && !campaign.startedAt ? new Date() : campaign.startedAt,
        },
      });
    });

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'CAMPAIGN_DISPATCHED',
      entityType: 'Campaign',
      entityId: campaign.id,
      metadata: { sentCount, blockedCount, failedCount },
    });

    return {
      sentCount,
      blockedCount,
      failedCount,
      remainingDailyLimit: Math.max(0, remainingLimit - sentCount),
    };
  }

  async trackOpen(trackingId: string) {
    await this.prisma.withEmailTrackingId(trackingId, async (tx) => {
      const log = await tx.emailLog.findUnique({
        where: { trackingId },
      });

      if (log && !log.openedAt) {
        await tx.emailLog.updateMany({
          where: { id: log.id, organizationId: log.organizationId },
          data: {
            openedAt: new Date(),
            ...(log.status === 'SENT' || log.status === 'DELIVERED'
              ? { status: 'OPENED' }
              : {}),
          },
        });
      }
    });

    return Buffer.from(
      'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
      'base64',
    );
  }
}
