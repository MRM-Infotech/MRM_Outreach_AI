import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSuppressionDto, BulkSuppressionDto } from './dto/suppression.dto';
import { SuppressionReason } from '@prisma/client';

@Injectable()
export class SuppressionsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveOrgId(orgId?: string): Promise<string> {
    if (orgId) return orgId;
    let org = await this.prisma.organization.findFirst();
    if (!org) {
      org = await this.prisma.organization.create({
        data: { name: 'MRM Default Organization', slug: 'mrm-default-org' },
      });
    }
    return org.id;
  }

  private normalizeEntry(entry: string): string {
    return entry.trim().toLowerCase();
  }

  async findAll(orgId?: string, search?: string, reason?: string) {
    const organizationId = await this.resolveOrgId(orgId);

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

    const [entries, total, unsubscribedCount, bounceCount, complaintCount] = await Promise.all([
      this.prisma.suppression.findMany({
        where,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.suppression.count({ where: { organizationId } }),
      this.prisma.suppression.count({
        where: { organizationId, reason: SuppressionReason.UNSUBSCRIBED },
      }),
      this.prisma.suppression.count({
        where: { organizationId, reason: SuppressionReason.HARD_BOUNCE },
      }),
      this.prisma.suppression.count({
        where: { organizationId, reason: SuppressionReason.COMPLAINT },
      }),
    ]);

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

  async create(dto: CreateSuppressionDto, orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);
    const normalized = this.normalizeEntry(dto.email);

    const existing = await this.prisma.suppression.findFirst({
      where: { organizationId, normalizedEmail: normalized },
    });

    if (existing) {
      throw new ConflictException(`Entry ${normalized} is already suppressed`);
    }

    const reason: SuppressionReason =
      dto.reason === 'UNSUBSCRIBED'
        ? SuppressionReason.UNSUBSCRIBED
        : dto.reason === 'HARD_BOUNCE'
        ? SuppressionReason.HARD_BOUNCE
        : dto.reason === 'COMPLAINT'
        ? SuppressionReason.COMPLAINT
        : SuppressionReason.MANUAL;

    return this.prisma.suppression.create({
      data: {
        organizationId,
        email: dto.email.trim(),
        normalizedEmail: normalized,
        reason,
        details: dto.notes?.trim() || null,
        source: 'MANUAL_ENTRY',
      },
    });
  }

  async bulkCreate(dto: BulkSuppressionDto, orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);
    const reason: SuppressionReason =
      dto.reason === 'UNSUBSCRIBED'
        ? SuppressionReason.UNSUBSCRIBED
        : dto.reason === 'HARD_BOUNCE'
        ? SuppressionReason.HARD_BOUNCE
        : dto.reason === 'COMPLAINT'
        ? SuppressionReason.COMPLAINT
        : SuppressionReason.MANUAL;

    const rawEntries = dto.entries || [];
    const validNormalized = Array.from(
      new Set(
        rawEntries
          .map((e) => this.normalizeEntry(e))
          .filter((e) => e.length > 3 && (e.includes('@') || e.startsWith('@')))
      )
    );

    if (validNormalized.length === 0) {
      return { addedCount: 0, skippedCount: 0 };
    }

    const existing = await this.prisma.suppression.findMany({
      where: {
        organizationId,
        normalizedEmail: { in: validNormalized },
      },
      select: { normalizedEmail: true },
    });

    const existingSet = new Set(existing.map((e) => e.normalizedEmail));
    const toInsert = validNormalized.filter((e) => !existingSet.has(e));

    if (toInsert.length > 0) {
      await this.prisma.suppression.createMany({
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

    return {
      addedCount: toInsert.length,
      skippedCount: validNormalized.length - toInsert.length,
    };
  }

  async remove(id: string, orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);
    const existing = await this.prisma.suppression.findFirst({
      where: { id, organizationId },
    });

    if (!existing) {
      throw new NotFoundException('Suppression entry not found');
    }

    return this.prisma.suppression.delete({
      where: { id },
    });
  }

  async handlePublicUnsubscribe(email: string, orgId?: string) {
    if (!email || !email.includes('@')) {
      return { success: false, message: 'Invalid email address' };
    }

    const organizationId = await this.resolveOrgId(orgId);
    const normalized = this.normalizeEntry(email);

    // Upsert suppression
    const existing = await this.prisma.suppression.findFirst({
      where: { organizationId, normalizedEmail: normalized },
    });

    if (!existing) {
      await this.prisma.suppression.create({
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

    // Update matching lead status
    await this.prisma.lead.updateMany({
      where: { organizationId, normalizedEmail: normalized },
      data: { status: 'NOT_INTERESTED' },
    });

    return { success: true, email: normalized };
  }
}
