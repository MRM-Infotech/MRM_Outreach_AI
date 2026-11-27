import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSmtpAccountDto } from './dto/create-smtp-account.dto';
import { encryptPassword, decryptPassword } from '../../common/utils/crypto.util';
import * as nodemailer from 'nodemailer';

@Injectable()
export class SmtpAccountsService {
  constructor(private readonly prisma: PrismaService) {}

  private async getOrCreateDefaultOrgId(orgId?: string): Promise<string> {
    if (orgId) return orgId;

    let org = await this.prisma.organization.findFirst();
    if (!org) {
      org = await this.prisma.organization.create({
        data: {
          name: 'MRM Default Organization',
          slug: 'mrm-default-org',
        },
      });
    }
    return org.id;
  }

  async findAll(orgId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const accounts = await this.prisma.smtpAccount.findMany({
      where: { organizationId },
      select: {
        id: true,
        displayName: true,
        fromName: true,
        fromEmail: true,
        replyToEmail: true,
        host: true,
        port: true,
        secure: true,
        username: true,
        dailyLimit: true,
        usedToday: true,
        isActive: true,
        lastUsedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return accounts;
  }

  async create(dto: CreateSmtpAccountDto, orgId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const passwordEncrypted = encryptPassword(dto.password);

    const { password, ...rest } = dto;

    return this.prisma.smtpAccount.create({
      data: {
        ...rest,
        passwordEncrypted,
        organizationId,
      },
      select: {
        id: true,
        displayName: true,
        fromName: true,
        fromEmail: true,
        replyToEmail: true,
        host: true,
        port: true,
        secure: true,
        username: true,
        dailyLimit: true,
        usedToday: true,
        isActive: true,
        createdAt: true,
      },
    });
  }

  async remove(id: string, orgId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const account = await this.prisma.smtpAccount.findFirst({
      where: { id, organizationId },
    });

    if (!account) {
      throw new NotFoundException(`SMTP Account with ID "${id}" not found`);
    }

    return this.prisma.smtpAccount.delete({
      where: { id },
    });
  }

  async testConnection(id: string, orgId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const account = await this.prisma.smtpAccount.findFirst({
      where: { id, organizationId },
    });

    if (!account) {
      throw new NotFoundException(`SMTP Account with ID "${id}" not found`);
    }

    try {
      const password = decryptPassword(account.passwordEncrypted);
      const transporter = nodemailer.createTransport({
        host: account.host,
        port: account.port,
        secure: account.secure,
        auth: {
          user: account.username,
          pass: password,
        },
        connectionTimeout: 8000,
      });

      await transporter.verify();
      return { success: true, message: 'SMTP connection verified successfully!' };
    } catch (err: any) {
      throw new BadRequestException(`SMTP Connection Failed: ${err?.message || 'Check host, port and credentials'}`);
    }
  }
}
