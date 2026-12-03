import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  SESClient,
  SendEmailCommand,
  SendRawEmailCommand,
  GetSendQuotaCommand,
} from '@aws-sdk/client-ses';
import * as crypto from 'crypto';
import { IEmailProvider, SendEmailParams, SendEmailResult } from './email-provider.interface';

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

@Injectable()
export class SesProvider implements IEmailProvider {
  private readonly logger = new Logger(SesProvider.name);
  private sesClient: SESClient | null = null;
  private readonly awsRegion: string;
  private readonly isEnabled: boolean;

  constructor(private readonly configService: ConfigService) {
    this.awsRegion = this.configService.get<string>('AWS_REGION', 'us-east-1');
    const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>('AWS_SECRET_ACCESS_KEY');

    if (accessKeyId && secretAccessKey) {
      this.sesClient = new SESClient({
        region: this.awsRegion,
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });
      this.isEnabled = true;
      this.logger.log(`Amazon SES client initialized for region: ${this.awsRegion}`);
    } else {
      this.isEnabled = false;
      this.logger.warn('Amazon SES credentials not configured. Running in simulated provider mode.');
    }
  }

  isConfigured(): boolean {
    return this.isEnabled && this.sesClient !== null;
  }

  async verifyConnection(): Promise<{
    connected: boolean;
    message: string;
    max24HourSend?: number;
    sentLast24Hours?: number;
  }> {
    if (!this.sesClient) {
      return {
        connected: false,
        message: 'Amazon SES credentials not configured. Using simulated provider mode.',
      };
    }

    try {
      const response = await this.sesClient.send(new GetSendQuotaCommand({}));
      return {
        connected: true,
        message: 'Amazon SES connection verified successfully.',
        max24HourSend: response.Max24HourSend,
        sentLast24Hours: response.SentLast24Hours,
      };
    } catch (error: any) {
      this.logger.error(`Amazon SES verification failed: ${error?.name || 'Error'}`);
      return {
        connected: false,
        message: 'Amazon SES verification failed.',
      };
    }
  }

  private buildRawMimeMessage(fromHeader: string, params: SendEmailParams): string {
    const boundary = `----=_Part_${crypto.randomBytes(12).toString('hex')}`;
    const lines: string[] = [
      `From: ${sanitizeHeaderValue(fromHeader)}`,
      `To: ${sanitizeHeaderValue(params.to)}`,
      ...(params.replyTo ? [`Reply-To: ${sanitizeHeaderValue(params.replyTo)}`] : []),
      `Subject: =?UTF-8?B?${Buffer.from(params.subject, 'utf8').toString('base64')}?=`,
      'MIME-Version: 1.0',
    ];

    if (params.headers) {
      for (const [key, value] of Object.entries(params.headers)) {
        lines.push(`${sanitizeHeaderValue(key)}: ${sanitizeHeaderValue(value)}`);
      }
    }

    lines.push(`Content-Type: multipart/alternative; boundary="${boundary}"`, '');

    if (params.text) {
      lines.push(
        `--${boundary}`,
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        Buffer.from(params.text, 'utf8').toString('base64'),
        '',
      );
    }

    lines.push(
      `--${boundary}`,
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from(params.html, 'utf8').toString('base64'),
      '',
      `--${boundary}--`,
    );

    return lines.join('\r\n');
  }

  async sendEmail(params: SendEmailParams): Promise<SendEmailResult> {
    const fromAddress =
      params.from || this.configService.get<string>('AWS_SES_FROM_EMAIL', 'noreply@mrmoutreach.ai');
    const fromHeader = params.fromName
      ? `"${sanitizeHeaderValue(params.fromName)}" <${sanitizeHeaderValue(fromAddress)}>`
      : sanitizeHeaderValue(fromAddress);

    if (!this.sesClient) {
      this.logger.log(`[SIMULATED SES] Dispatching email via simulated SES`);
      const messageId = `ses-sim-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      return {
        messageId,
        success: true,
        provider: 'SES',
      };
    }

    try {
      if (params.headers && Object.keys(params.headers).length > 0) {
        const rawMessage = this.buildRawMimeMessage(fromHeader, params);
        const rawCommand = new SendRawEmailCommand({
          Source: fromAddress,
          Destinations: [params.to],
          RawMessage: {
            Data: Buffer.from(rawMessage, 'utf8'),
          },
        });
        const response = await this.sesClient.send(rawCommand);
        return {
          messageId: response.MessageId || `ses-${Date.now()}`,
          success: true,
          provider: 'SES',
        };
      }

      const command = new SendEmailCommand({
        Source: fromHeader,
        Destination: {
          ToAddresses: [params.to],
        },
        ...(params.replyTo ? { ReplyToAddresses: [params.replyTo] } : {}),
        Message: {
          Subject: {
            Data: params.subject,
            Charset: 'UTF-8',
          },
          Body: {
            Html: {
              Data: params.html,
              Charset: 'UTF-8',
            },
            ...(params.text
              ? {
                  Text: {
                    Data: params.text,
                    Charset: 'UTF-8',
                  },
                }
              : {}),
          },
        },
      });

      const response = await this.sesClient.send(command);
      return {
        messageId: response.MessageId || `ses-${Date.now()}`,
        success: true,
        provider: 'SES',
      };
    } catch (error: any) {
      this.logger.error(`Failed to send email via Amazon SES: ${error?.name || 'Error'}`);
      return {
        messageId: '',
        success: false,
        provider: 'SES',
        error: 'SES delivery failed',
      };
    }
  }
}
