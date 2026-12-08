import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  private createTransporter() {
    const host = process.env.SMTP_HOST || process.env.MAIL_HOST || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT || process.env.MAIL_PORT || 465);
    const secure = process.env.SMTP_SECURE
      ? process.env.SMTP_SECURE === 'true'
      : port === 465;
    const user = process.env.SMTP_USER || process.env.MAIL_USER;
    const pass =
      process.env.SMTP_PASS || process.env.SMTP_PASSWORD || process.env.MAIL_PASSWORD;

    if (!user || !pass) {
      this.logger.warn('SMTP_USER/MAIL_USER or SMTP_PASS/MAIL_PASSWORD missing.');
      throw new BadRequestException(
        'Email delivery is not configured on the server (SMTP_USER / SMTP_PASS missing).',
      );
    }

    return nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });
  }

  async sendEmail(params: {
    to: string;
    subject: string;
    html: string;
    replyTo?: string;
  }): Promise<void> {
    const transporter = this.createTransporter();
    const senderEmail = process.env.SMTP_USER || process.env.MAIL_USER;
    const from =
      process.env.SMTP_FROM ||
      process.env.MAIL_FROM ||
      `"MRM Outreach AI" <${senderEmail}>`;

    try {
      await transporter.sendMail({
        from,
        to: params.to,
        replyTo: params.replyTo,
        subject: params.subject,
        html: params.html,
      });
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : 'SMTP connection failed';
      this.logger.error(`SMTP sendMail failed for ${params.to}: ${msg}`);
      throw new BadRequestException(
        `Email delivery failed: ${msg}. Verify SMTP_USER, SMTP_PASS (App Password), SMTP_HOST, and SMTP_PORT.`,
      );
    }
  }

  async sendOtpEmail(to: string, otp: string): Promise<void> {
    await this.sendEmail({
      to,
      subject: `Your MRM Outreach AI Verification Code: ${otp}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #0f172a; margin-bottom: 8px;">Email Verification Code</h2>
          <p style="color: #475569; font-size: 14px;">Use the 6-digit code below to verify your account. This code expires in <strong>5 minutes</strong>.</p>
          <div style="background: #f1f5f9; border-radius: 8px; padding: 16px; text-align: center; margin: 20px 0;">
            <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #2563eb;">${otp}</span>
          </div>
          <p style="color: #94a3b8; font-size: 12px;">If you did not request this code, you can safely ignore this email.</p>
        </div>
      `,
    });
  }

  async sendBookingNotification(booking: {
    name?: string;
    email?: string;
    phone?: string;
    service?: string;
    preferredDate?: string;
    notes?: string;
  }): Promise<void> {
    const adminEmail =
      process.env.ADMIN_EMAIL || process.env.SMTP_USER || process.env.MAIL_USER;
    if (!adminEmail) {
      throw new BadRequestException(
        'ADMIN_EMAIL is not configured in environment variables.',
      );
    }

    await this.sendEmail({
      to: adminEmail,
      replyTo: booking.email || undefined,
      subject: `New Booking Request${booking.name ? ` from ${booking.name}` : ''}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="margin: 0 0 16px; color: #0f172a;">New Booking Received</h2>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr><td style="padding: 8px 0; color: #64748b;"><strong>Name:</strong></td><td style="padding: 8px 0;">${booking.name || 'N/A'}</td></tr>
            <tr><td style="padding: 8px 0; color: #64748b;"><strong>Email:</strong></td><td style="padding: 8px 0;">${booking.email || 'N/A'}</td></tr>
            <tr><td style="padding: 8px 0; color: #64748b;"><strong>Phone:</strong></td><td style="padding: 8px 0;">${booking.phone || 'N/A'}</td></tr>
            <tr><td style="padding: 8px 0; color: #64748b;"><strong>Service:</strong></td><td style="padding: 8px 0;">${booking.service || 'N/A'}</td></tr>
            <tr><td style="padding: 8px 0; color: #64748b;"><strong>Preferred Date:</strong></td><td style="padding: 8px 0;">${booking.preferredDate || 'N/A'}</td></tr>
            <tr><td style="padding: 8px 0; color: #64748b;"><strong>Notes:</strong></td><td style="padding: 8px 0;">${booking.notes || 'None'}</td></tr>
          </table>
        </div>
      `,
    });
  }
}
