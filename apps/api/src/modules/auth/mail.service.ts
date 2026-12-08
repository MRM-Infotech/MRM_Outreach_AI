import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  private createTransporter() {
    const port = Number(process.env.MAIL_PORT || 587);
    return nodemailer.createTransport({
      host: process.env.MAIL_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASSWORD,
      },
    });
  }

  async sendOtpEmail(to: string, otp: string): Promise<void> {
    if (!process.env.MAIL_USER || !process.env.MAIL_PASSWORD) {
      this.logger.warn(`MAIL_USER/MAIL_PASSWORD missing; cannot send OTP email to ${to}`);
      throw new InternalServerErrorException(
        'Email delivery is not configured on the server (MAIL_USER / MAIL_PASSWORD missing).',
      );
    }

    const transporter = this.createTransporter();
    await transporter.sendMail({
      from: process.env.MAIL_FROM || `"MRM Outreach AI" <${process.env.MAIL_USER}>`,
      to,
      subject: `Your MRM Outreach AI Verification Code: ${otp}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #0f172a; margin-bottom: 8px;">Verification Code</h2>
          <p style="color: #475569; font-size: 14px;">Use the 6-digit code below to complete your login. This code expires in <strong>60 seconds</strong>.</p>
          <div style="background: #f1f5f9; border-radius: 8px; padding: 16px; text-align: center; margin: 20px 0;">
            <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #2563eb;">${otp}</span>
          </div>
          <p style="color: #94a3b8; font-size: 12px;">If you did not request this code, you can safely ignore this email.</p>
        </div>
      `,
    });
  }
}
