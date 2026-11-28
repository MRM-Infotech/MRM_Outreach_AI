import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SESClient, SendEmailCommand, GetSendQuotaCommand } from '@aws-sdk/client-ses';
import { IEmailProvider, SendEmailParams, SendEmailResult } from './email-provider.interface';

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
      this.logger.warn('Amazon SES credentials not fully configured (AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY missing). Running in fallback/simulation mode.');
    }
  }

  isConfigured(): boolean {
    return this.isEnabled && this.sesClient !== null;
  }

  async verifyConnection(): Promise<{ connected: boolean; message: string; max24HourSend?: number; sentLast24Hours?: number }> {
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
      this.logger.error(`Amazon SES verification failed: ${error.message}`);
      return {
        connected: false,
        message: `Amazon SES verification error: ${error.message}`,
      };
    }
  }

  async sendEmail(params: SendEmailParams): Promise<SendEmailResult> {
    const fromAddress = params.from || this.configService.get<string>('AWS_SES_FROM_EMAIL', 'noreply@mrmoutreach.ai');

    if (!this.sesClient) {
      this.logger.log(`[SIMULATED SES] Dispatching email to ${params.to} from ${fromAddress}`);
      const messageId = `ses-sim-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      return {
        messageId,
        success: true,
        provider: 'SES',
      };
    }

    try {
      const command = new SendEmailCommand({
        Source: fromAddress,
        Destination: {
          ToAddresses: [params.to],
        },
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
      this.logger.log(`Email successfully dispatched via Amazon SES. MessageId: ${response.MessageId}`);

      return {
        messageId: response.MessageId || `ses-${Date.now()}`,
        success: true,
        provider: 'SES',
      };
    } catch (error: any) {
      this.logger.error(`Failed to send email via Amazon SES to ${params.to}: ${error.message}`, error.stack);
      return {
        messageId: '',
        success: false,
        provider: 'SES',
        error: error.message,
      };
    }
  }
}
