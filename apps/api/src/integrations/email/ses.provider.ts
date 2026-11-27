import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IEmailProvider, SendEmailParams, SendEmailResult } from './email-provider.interface';

@Injectable()
export class SesProvider implements IEmailProvider {
  private readonly logger = new Logger(SesProvider.name);
  private readonly awsRegion: string;

  constructor(private readonly configService: ConfigService) {
    this.awsRegion = this.configService.get<string>('AWS_REGION', 'us-east-1');
  }

  async sendEmail(params: SendEmailParams): Promise<SendEmailResult> {
    this.logger.log(`Dispatching email to ${params.to} via Amazon SES in region ${this.awsRegion}`);
    // Ready for @aws-sdk/client-ses integration
    const messageId = `ses-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    return {
      messageId,
      success: true,
      provider: 'SES',
    };
  }
}
