import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, SuppressionReason } from '@prisma/client';
import axios from 'axios';
import * as crypto from 'crypto';
import { z } from 'zod';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { shouldAutoPauseCampaign } from '../campaigns/services/deliverability-guard.service';

const snsEnvelopeSchema = z.object({
  Type: z.enum([
    'Notification',
    'SubscriptionConfirmation',
    'UnsubscribeConfirmation',
  ]),
  MessageId: z.string().min(1).max(200),
  TopicArn: z.string().min(1).max(512),
  Message: z.string(),
  Timestamp: z.string().min(1),
  SignatureVersion: z.enum(['1', '2']),
  Signature: z.string().min(1),
  SigningCertURL: z.string().url(),
  Subject: z.string().optional(),
  SubscribeURL: z.string().url().optional(),
  Token: z.string().optional(),
});

type SnsEnvelope = z.infer<typeof snsEnvelopeSchema>;

const SNS_HOST_REGEX = /^sns\.[a-z0-9-]+\.amazonaws\.com$/i;

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);
  private readonly certCache = new Map<string, string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  private assertValidAwsSnsUrl(rawUrl: string): URL {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') {
      throw new UnauthorizedException('Invalid SNS certificate protocol');
    }
    if (!SNS_HOST_REGEX.test(parsed.hostname)) {
      throw new UnauthorizedException('Untrusted SNS certificate host');
    }
    if (!parsed.pathname.endsWith('.pem')) {
      throw new UnauthorizedException('Invalid SNS certificate path');
    }
    return parsed;
  }

  private buildCanonicalStringToSign(envelope: SnsEnvelope): string {
    const pairs: Array<[string, string]> = [];

    if (envelope.Type === 'Notification') {
      pairs.push(['Message', envelope.Message]);
      pairs.push(['MessageId', envelope.MessageId]);
      if (envelope.Subject !== undefined) {
        pairs.push(['Subject', envelope.Subject]);
      }
      pairs.push(['Timestamp', envelope.Timestamp]);
      pairs.push(['TopicArn', envelope.TopicArn]);
      pairs.push(['Type', envelope.Type]);
    } else {
      pairs.push(['Message', envelope.Message]);
      pairs.push(['MessageId', envelope.MessageId]);
      if (envelope.SubscribeURL !== undefined) {
        pairs.push(['SubscribeURL', envelope.SubscribeURL]);
      }
      pairs.push(['Timestamp', envelope.Timestamp]);
      if (envelope.Token !== undefined) {
        pairs.push(['Token', envelope.Token]);
      }
      pairs.push(['TopicArn', envelope.TopicArn]);
      pairs.push(['Type', envelope.Type]);
    }

    return pairs.map(([k, v]) => `${k}\n${v}\n`).join('');
  }

  private async getSigningCertificate(certUrl: string): Promise<string> {
    this.assertValidAwsSnsUrl(certUrl);

    const cached = this.certCache.get(certUrl);
    if (cached) {
      return cached;
    }

    const resp = await axios.get<string>(certUrl, {
      timeout: 5000,
      maxContentLength: 64 * 1024,
      responseType: 'text',
    });

    if (typeof resp.data !== 'string' || !resp.data.includes('BEGIN CERTIFICATE')) {
      throw new UnauthorizedException('Invalid SNS signing certificate');
    }

    this.certCache.set(certUrl, resp.data);
    return resp.data;
  }

  private async verifySnsSignature(envelope: SnsEnvelope): Promise<void> {
    try {
      const certPem = await this.getSigningCertificate(envelope.SigningCertURL);
      const stringToSign = this.buildCanonicalStringToSign(envelope);
      const algorithm = envelope.SignatureVersion === '2' ? 'RSA-SHA256' : 'RSA-SHA1';

      const verifier = crypto.createVerify(algorithm);
      verifier.update(stringToSign, 'utf8');
      const isValid = verifier.verify(certPem, envelope.Signature, 'base64');

      if (!isValid) {
        throw new UnauthorizedException('Invalid SNS signature');
      }
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException('SNS signature verification failed');
    }
  }

  async handleSesWebhook(rawPayload: unknown) {
    const payloadObj =
      typeof rawPayload === 'string'
        ? (() => {
            try {
              return JSON.parse(rawPayload);
            } catch {
              throw new BadRequestException('Invalid JSON payload');
            }
          })()
        : rawPayload;

    const parsed = snsEnvelopeSchema.safeParse(payloadObj);
    if (!parsed.success) {
      throw new BadRequestException('Invalid SNS message envelope');
    }

    const envelope = parsed.data;
    await this.verifySnsSignature(envelope);

    const allowlist = (process.env.SNS_TOPIC_ARN_ALLOWLIST ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (allowlist.length > 0 && !allowlist.includes(envelope.TopicArn)) {
      throw new UnauthorizedException('Untrusted SNS TopicArn');
    }

    // Handle SNS topic subscription confirmation
    if (envelope.Type === 'SubscriptionConfirmation') {
      if (envelope.SubscribeURL) {
        const subscribeUrl = new URL(envelope.SubscribeURL);
        if (
          subscribeUrl.protocol === 'https:' &&
          SNS_HOST_REGEX.test(subscribeUrl.hostname)
        ) {
          await axios.get(subscribeUrl.toString(), { timeout: 5000 });
        }
      }
      return { received: true, type: envelope.Type };
    }

    if (envelope.Type === 'UnsubscribeConfirmation') {
      return { received: true, type: envelope.Type };
    }

    let sesEvent: any;
    try {
      sesEvent = JSON.parse(envelope.Message);
    } catch {
      throw new BadRequestException('Invalid SES JSON notification message');
    }

    const eventType: string =
      sesEvent?.notificationType || sesEvent?.eventType || 'UNKNOWN';

    // Deduplicate webhook processing by (provider, externalEventId)
    try {
      await this.prisma.webhookEvent.create({
        data: {
          provider: 'SES',
          externalEventId: envelope.MessageId,
          eventType,
          payload: {
            notificationType: eventType,
            mailMessageId: sesEvent?.mail?.messageId || null,
          },
        },
      });
    } catch (err: any) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        return { received: true, duplicate: true };
      }
      throw err;
    }

    const mailMessageId: string | undefined = sesEvent?.mail?.messageId;
    if (!mailMessageId) {
      return { received: true, processed: false };
    }

    const emailMessage = await this.prisma.withSesMessageId(mailMessageId, (tx) =>
      tx.emailMessage.findUnique({
        where: { providerMessageId: mailMessageId },
        include: {
          campaignRecipient: true,
        },
      }),
    );

    if (!emailMessage) {
      this.logger.warn(`SES webhook received for unknown providerMessageId`);
      return { received: true, processed: false };
    }

    const organizationId = emailMessage.organizationId;

    await this.prisma.withWorkspace(organizationId, async (tx) => {
      if (eventType === 'Bounce') {
        const bounceType = sesEvent?.bounce?.bounceType;
        const bouncedRecipients: Array<{ emailAddress?: string }> =
          sesEvent?.bounce?.bouncedRecipients || [];

        await tx.emailEvent.create({
          data: {
            organizationId,
            emailMessageId: emailMessage.id,
            eventType: 'BOUNCED',
            providerEventId: envelope.MessageId,
            metadata: { bounceType: bounceType || 'Unknown' },
          },
        });

        await tx.emailMessage.updateMany({
          where: { id: emailMessage.id, organizationId },
          data: { status: 'BOUNCED', bouncedAt: new Date() },
        });

        await tx.campaignRecipient.updateMany({
          where: { id: emailMessage.campaignRecipientId, organizationId },
          data: { status: 'BOUNCED' },
        });

        if (bounceType === 'Permanent') {
          for (const recipient of bouncedRecipients) {
            const addr = recipient.emailAddress?.trim().toLowerCase();
            if (!addr) continue;

            await tx.suppression.upsert({
              where: {
                organizationId_normalizedEmail: {
                  organizationId,
                  normalizedEmail: addr,
                },
              },
              update: {
                reason: SuppressionReason.HARD_BOUNCE,
                source: 'SES_WEBHOOK',
              },
              create: {
                organizationId,
                email: addr,
                normalizedEmail: addr,
                reason: SuppressionReason.HARD_BOUNCE,
                source: 'SES_WEBHOOK',
                details: 'Permanent hard bounce reported by Amazon SES',
              },
            });

            await tx.lead.updateMany({
              where: { organizationId, normalizedEmail: addr },
              data: { status: 'INVALID' },
            });
          }
        }
      } else if (eventType === 'Complaint') {
        const complainedRecipients: Array<{ emailAddress?: string }> =
          sesEvent?.complaint?.complainedRecipients || [];

        await tx.emailEvent.create({
          data: {
            organizationId,
            emailMessageId: emailMessage.id,
            eventType: 'COMPLAINT',
            providerEventId: envelope.MessageId,
            metadata: {
              feedbackType: sesEvent?.complaint?.complaintFeedbackType || 'abuse',
            },
          },
        });

        await tx.emailMessage.updateMany({
          where: { id: emailMessage.id, organizationId },
          data: { status: 'COMPLAINED' },
        });

        await tx.campaignRecipient.updateMany({
          where: { id: emailMessage.campaignRecipientId, organizationId },
          data: { status: 'UNSUBSCRIBED' },
        });

        for (const recipient of complainedRecipients) {
          const addr = recipient.emailAddress?.trim().toLowerCase();
          if (!addr) continue;

          await tx.suppression.upsert({
            where: {
              organizationId_normalizedEmail: {
                organizationId,
                normalizedEmail: addr,
              },
            },
            update: {
              reason: SuppressionReason.SES_COMPLAINT,
              source: 'SES_WEBHOOK',
            },
            create: {
              organizationId,
              email: addr,
              normalizedEmail: addr,
              reason: SuppressionReason.SES_COMPLAINT,
              source: 'SES_WEBHOOK',
              details: 'Spam complaint reported by Amazon SES',
            },
          });

          await tx.lead.updateMany({
            where: { organizationId, normalizedEmail: addr },
            data: { status: 'NOT_INTERESTED' },
          });
        }
      } else if (eventType === 'Delivery') {
        await tx.emailEvent.create({
          data: {
            organizationId,
            emailMessageId: emailMessage.id,
            eventType: 'DELIVERED',
            providerEventId: envelope.MessageId,
          },
        });

        await tx.emailMessage.updateMany({
          where: { id: emailMessage.id, organizationId },
          data: { status: 'DELIVERED', deliveredAt: new Date() },
        });

        await tx.campaignRecipient.updateMany({
          where: { id: emailMessage.campaignRecipientId, organizationId },
          data: { status: 'DELIVERED' },
        });
      }

      if (eventType === 'Bounce' || eventType === 'Complaint') {
        const campaignId = emailMessage.campaignRecipient?.campaignId;
        if (campaignId) {
          const [sentTotal, bounceTotal, complaintTotal] = await Promise.all([
            tx.emailMessage.count({
              where: {
                organizationId,
                campaignRecipient: { campaignId },
                status: { in: ['SENT', 'DELIVERED', 'BOUNCED', 'COMPLAINED'] },
              },
            }),
            tx.emailMessage.count({
              where: {
                organizationId,
                campaignRecipient: { campaignId },
                status: 'BOUNCED',
              },
            }),
            tx.emailMessage.count({
              where: {
                organizationId,
                campaignRecipient: { campaignId },
                status: 'COMPLAINED',
              },
            }),
          ]);

          const pauseCheck = shouldAutoPauseCampaign({
            sentCount: sentTotal,
            hardBounceCount: bounceTotal,
            complaintCount: complaintTotal,
          });

          if (pauseCheck.pause) {
            await tx.campaign.updateMany({
              where: { id: campaignId, organizationId, status: 'RUNNING' },
              data: { status: 'PAUSED' },
            });
          }
        }
      }
    });

    await this.auditLogs.record({
      organizationId,
      action: 'SES_WEBHOOK_PROCESSED',
      entityType: 'EmailMessage',
      entityId: emailMessage.id,
      metadata: { eventType, externalEventId: envelope.MessageId },
    });

    return { received: true, processed: true, eventType };
  }
}
