import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { SuppressionReason } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateSuppressionDto, BulkSuppressionDto } from './dto/suppression.dto';

@Injectable()
export class SuppressionsService {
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

  private normalizeEntry(entry: string): string {
    return entry.trim().toLowerCase();
  }

  private mapReason(raw?: string): SuppressionReason {
    switch (raw) {
      case 'UNSUBSCRIBED':
        return SuppressionReason.UNSUBSCRIBED;
      case 'HARD_BOUNCE':
        return SuppressionReason.HARD_BOUNCE;
      case 'COMPLAINT':
        return SuppressionReason.COMPLAINT;
      case 'SES_COMPLAINT':
        return SuppressionReason.SES_COMPLAINT;
      default:
        return SuppressionReason.MANUAL;
    }
  }

  async findAll(orgId?: string, search?: string, reason?: string) {
    const organizationId = this.requireOrgId(orgId);

    const where: any = { organizationId };

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      where.OR = [
        { email: { contains: q, mode: 'insensitive' } },
        { details: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (reason && reason !== 'ALL') {
      where.reason = reason as SuppressionReason;
    }

    const [entries, total, unsubscribedCount, bounceCount, complaintCount] =
      await this.prisma.withWorkspace(organizationId, (tx) =>
        Promise.all([
          tx.suppression.findMany({
            where,
            orderBy: { createdAt: 'desc' },
          }),
          tx.suppression.count({ where: { organizationId } }),
          tx.suppression.count({
            where: { organizationId, reason: SuppressionReason.UNSUBSCRIBED },
          }),
          tx.suppression.count({
            where: { organizationId, reason: SuppressionReason.HARD_BOUNCE },
          }),
          tx.suppression.count({
            where: {
              organizationId,
              reason: { in: [SuppressionReason.COMPLAINT, SuppressionReason.SES_COMPLAINT] },
            },
          }),
        ]),
      );

    const domainCount = entries.filter((e) => e.email.startsWith('@')).length;

    return {
      entries,
      stats: {
        total,
        unsubscribed: unsubscribedCount,
        bounced: bounceCount,
        complaints: complaintCount,
        domains: domainCount,
      },
    };
  }

  async create(dto: CreateSuppressionDto, orgId?: string, userId?: string) {
    const organizationId = this.requireOrgId(orgId);
    const normalized = this.normalizeEntry(dto.email);
    const reason = this.mapReason(dto.reason);

    const created = await this.prisma.withWorkspace(organizationId, async (tx) => {
      const existing = await tx.suppression.findFirst({
        where: { organizationId, normalizedEmail: normalized },
      });

      if (existing) {
        throw new ConflictException(`Entry ${normalized} is already suppressed`);
      }

      return tx.suppression.create({
        data: {
          organizationId,
          email: dto.email.trim(),
          normalizedEmail: normalized,
          reason,
          details: dto.notes?.trim() || null,
          source: 'MANUAL_ENTRY',
        },
      });
    });

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'SUPPRESSION_CREATED',
      entityType: 'Suppression',
      entityId: created.id,
      metadata: { reason },
    });

    return created;
  }

  async bulkCreate(dto: BulkSuppressionDto, orgId?: string, userId?: string) {
    const organizationId = this.requireOrgId(orgId);
    const reason = this.mapReason(dto.reason);

    const rawEntries = dto.entries || [];
    const validNormalized = Array.from(
      new Set(
        rawEntries
          .map((e) => this.normalizeEntry(e))
          .filter((e) => e.length > 3 && (e.includes('@') || e.startsWith('@'))),
      ),
    );

    if (validNormalized.length === 0) {
      return { addedCount: 0, skippedCount: 0 };
    }

    const addedCount = await this.prisma.withWorkspace(organizationId, async (tx) => {
      const existing = await tx.suppression.findMany({
        where: {
          organizationId,
          normalizedEmail: { in: validNormalized },
        },
        select: { normalizedEmail: true },
      });

      const existingSet = new Set(existing.map((e) => e.normalizedEmail));
      const toInsert = validNormalized.filter((e) => !existingSet.has(e));

      if (toInsert.length > 0) {
        await tx.suppression.createMany({
          data: toInsert.map((item) => ({
            organizationId,
            email: item,
            normalizedEmail: item,
            reason,
            details: dto.notes?.trim() || 'Bulk import',
            source: 'BULK_IMPORT',
          })),
          skipDuplicates: true,
        });
      }

      return toInsert.length;
    });

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'SUPPRESSION_BULK_CREATED',
      entityType: 'Suppression',
      entityId: 'bulk',
      metadata: { addedCount, reason },
    });

    return {
      addedCount,
      skippedCount: validNormalized.length - addedCount,
    };
  }

  async remove(id: string, orgId?: string, userId?: string) {
    const organizationId = this.requireOrgId(orgId);

    const deleted = await this.prisma.withWorkspace(organizationId, async (tx) => {
      const existing = await tx.suppression.findFirst({
        where: { id, organizationId },
      });

      if (!existing) {
        throw new NotFoundException('Suppression entry not found');
      }

      return tx.suppression.delete({
        where: { id },
      });
    });

    await this.auditLogs.record({
      organizationId,
      userId,
      action: 'SUPPRESSION_REMOVED',
      entityType: 'Suppression',
      entityId: id,
    });

    return deleted;
  }

  async createUnsubscribeToken(
    organizationId: string,
    email: string,
  ): Promise<{ rawToken: string; unsubscribeUrl: string }> {
    const normalizedEmail = this.normalizeEntry(email);
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);

    await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.unsubscribeToken.create({
        data: {
          organizationId,
          email: normalizedEmail,
          tokenHash,
          expiresAt,
        },
      }),
    );

    const publicUrl = process.env.API_PUBLIC_URL || 'http://localhost:3001/api';
    const unsubscribeUrl = `${publicUrl}/public/unsubscribe?token=${encodeURIComponent(rawToken)}`;

    return { rawToken, unsubscribeUrl };
  }

  async handleTokenUnsubscribe(
    rawToken: string,
  ): Promise<{ success: boolean; email?: string; message: string }> {
    const cleanToken = rawToken?.trim();
    if (!cleanToken || cleanToken.length < 16 || cleanToken.length > 256) {
      return { success: false, message: 'Invalid or expired unsubscribe token.' };
    }

    const tokenHash = crypto.createHash('sha256').update(cleanToken).digest('hex');

    const tokenRecord = await this.prisma.withUnsubscribeTokenHash(tokenHash, (tx) =>
      tx.unsubscribeToken.findUnique({
        where: { tokenHash },
      }),
    );

    if (!tokenRecord || tokenRecord.expiresAt <= new Date()) {
      return { success: false, message: 'Invalid or expired unsubscribe token.' };
    }

    const normalized = this.normalizeEntry(tokenRecord.email);

    await this.prisma.withWorkspace(tokenRecord.organizationId, async (tx) => {
      if (!tokenRecord.usedAt) {
        await tx.unsubscribeToken.updateMany({
          where: { id: tokenRecord.id, organizationId: tokenRecord.organizationId },
          data: { usedAt: new Date() },
        });
      }

      const existing = await tx.suppression.findFirst({
        where: {
          organizationId: tokenRecord.organizationId,
          normalizedEmail: normalized,
        },
      });

      if (!existing) {
        await tx.suppression.create({
          data: {
            organizationId: tokenRecord.organizationId,
            email: normalized,
            normalizedEmail: normalized,
            reason: SuppressionReason.UNSUBSCRIBED,
            source: 'ONE_CLICK_UNSUBSCRIBE',
            details: 'Unsubscribed by recipient via opaque token link',
          },
        });
      }

      await tx.lead.updateMany({
        where: {
          organizationId: tokenRecord.organizationId,
          normalizedEmail: normalized,
        },
        data: { status: 'NOT_INTERESTED' },
      });

      await tx.campaignRecipient.updateMany({
        where: {
          organizationId: tokenRecord.organizationId,
          normalizedEmail: normalized,
          status: { in: ['PENDING', 'APPROVED', 'QUEUED', 'SENT', 'DELIVERED'] },
        },
        data: { status: 'UNSUBSCRIBED' },
      });
    });

    return {
      success: true,
      email: normalized,
      message: 'You have been unsubscribed from future outreach emails.',
    };
  }

  /**
   * Legacy helper kept compatible with /api/suppressions/unsubscribe.
   */
  async handlePublicUnsubscribe(email: string, orgId?: string) {
    if (!email || !email.includes('@') || !orgId) {
      return { success: false, message: 'Invalid unsubscribe parameters' };
    }

    const organizationId = orgId;
    const normalized = this.normalizeEntry(email);

    await this.prisma.withWorkspace(organizationId, async (tx) => {
      const existing = await tx.suppression.findFirst({
        where: { organizationId, normalizedEmail: normalized },
      });

      if (!existing) {
        await tx.suppression.create({
          data: {
            organizationId,
            email: email.trim(),
            normalizedEmail: normalized,
            reason: SuppressionReason.UNSUBSCRIBED,
            source: 'ONE_CLICK_UNSUBSCRIBE',
            details: 'Unsubscribed by recipient via public link',
          },
        });
      }

      await tx.lead.updateMany({
        where: { organizationId, normalizedEmail: normalized },
        data: { status: 'NOT_INTERESTED' },
      });

      await tx.campaignRecipient.updateMany({
        where: {
          organizationId,
          normalizedEmail: normalized,
          status: { in: ['PENDING', 'APPROVED', 'QUEUED', 'SENT', 'DELIVERED'] },
        },
        data: { status: 'UNSUBSCRIBED' },
      });
    });

    return { success: true, email: normalized };
  }
}
