export interface SendEmailParams {
  to: string;
  from: string;
  fromName?: string;
  replyTo?: string;
  subject: string;
  html: string;
  text?: string;
  headers?: Record<string, string>;
  metadata?: Record<string, string>;
}

export interface SendEmailResult {
  messageId: string;
  success: boolean;
  provider: string;
  error?: string;
}

export interface IEmailProvider {
  sendEmail(params: SendEmailParams): Promise<SendEmailResult>;
}
