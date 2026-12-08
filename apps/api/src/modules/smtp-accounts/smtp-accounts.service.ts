import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateSmtpAccountDto } from './dto/create-smtp-account.dto';
import { encryptPassword, decryptPassword } from '../../common/utils/crypto.util';

@Injectable()
export class SmtpAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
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
      tx.smtpAccount.findMany({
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
      }),
    );
  }

  async create(dto: CreateSmtpAccountDto, orgId?: string, userId?: string) {
    const organizationId = this.requireOrgId(orgId);
    const passwordEncrypted = encryptPassword(dto.password);
    const { password, ...rest } = dto;

    const created = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.smtpAccount.create({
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
      }),
    );

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'SMTP_ACCOUNT_CREATED',
      entityType: 'SmtpAccount',
      entityId: created.id,
      metadata: { displayName: created.displayName, fromEmail: created.fromEmail },
    });

    return created;
  }

  async remove(id: string, orgId?: string, userId?: string) {
    const organizationId = this.requireOrgId(orgId);

    const deleted = await this.prisma.withWorkspace(organizationId, async (tx) => {
      const account = await tx.smtpAccount.findFirst({
        where: { id, organizationId },
      });

      if (!account) {
        throw new NotFoundException(`SMTP Account with ID "${id}" not found`);
      }

      return tx.smtpAccount.delete({
        where: { id },
        select: {
          id: true,
          displayName: true,
          fromEmail: true,
        },
      });
    });

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'SMTP_ACCOUNT_DELETED',
      entityType: 'SmtpAccount',
      entityId: id,
    });

    return deleted;
  }

  async testConnection(id: string, orgId?: string) {
    const organizationId = this.requireOrgId(orgId);
    const account = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.smtpAccount.findFirst({
        where: { id, organizationId },
      }),
    );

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
    } catch {
      throw new BadRequestException('SMTP Connection Failed: Check host, port and credentials');
    }
  }
}
