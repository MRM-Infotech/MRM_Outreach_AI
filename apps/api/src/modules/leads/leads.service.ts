import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { QueryLeadsDto } from './dto/query-leads.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class LeadsService {
  constructor(private readonly prisma: PrismaService) {}

  private normalizeEmail(email?: string): string | null {
    if (!email) return null;
    return email.trim().toLowerCase();
  }

  private normalizeDomain(website?: string, email?: string): string | null {
    let raw = website || '';
    if (!raw && email && email.includes('@')) {
      raw = email.split('@')[1];
    }
    if (!raw) return null;

    let domain = raw.trim().toLowerCase();
    domain = domain.replace(/^https?:\/\//i, '');
    domain = domain.replace(/^www\./i, '');
    domain = domain.split('/')[0].split('?')[0].split(':')[0];
    return domain || null;
  }

  private normalizeBusinessName(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]/g, '');
  }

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

  async findAll(query: QueryLeadsDto, orgId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.LeadWhereInput = {
      organizationId,
      deletedAt: null,
      isArchived: false,
    };

    if (query.status) {
      where.status = query.status;
    }

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { businessName: { contains: s, mode: 'insensitive' } },
        { businessEmail: { contains: s, mode: 'insensitive' } },
        { location: { contains: s, mode: 'insensitive' } },
        { businessCategory: { contains: s, mode: 'insensitive' } },
        { website: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [total, data] = await Promise.all([
      this.prisma.lead.count({ where }),
      this.prisma.lead.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async findOne(id: string, orgId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const lead = await this.prisma.lead.findFirst({
      where: {
        id,
        organizationId,
        deletedAt: null,
      },
      include: {
        contacts: true,
        notes: true,
        emailLogs: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!lead) {
      throw new NotFoundException(`Lead with ID "${id}" not found`);
    }

    return lead;
  }

  async create(dto: CreateLeadDto, orgId?: string) {
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);
    const normalizedEmail = this.normalizeEmail(dto.businessEmail);
    const normalizedDomain = this.normalizeDomain(dto.website, dto.businessEmail);
    const normalizedBusinessName = this.normalizeBusinessName(dto.businessName);

    if (normalizedEmail) {
      const existing = await this.prisma.lead.findFirst({
        where: {
          organizationId,
          normalizedEmail,
          deletedAt: null,
        },
      });

      if (existing) {
        throw new ConflictException(
          `A lead with email "${dto.businessEmail}" already exists for this organization.`,
        );
      }
    }

    return this.prisma.lead.create({
      data: {
        ...dto,
        organizationId,
        normalizedEmail,
        normalizedDomain,
        normalizedBusinessName,
      },
    });
  }

  async update(id: string, dto: UpdateLeadDto, orgId?: string) {
    await this.findOne(id, orgId);
    const organizationId = await this.getOrCreateDefaultOrgId(orgId);

    const data: Prisma.LeadUpdateInput = { ...dto };

    if (dto.businessEmail !== undefined) {
      const normalizedEmail = this.normalizeEmail(dto.businessEmail);
      data.normalizedEmail = normalizedEmail;

      if (normalizedEmail) {
        const existing = await this.prisma.lead.findFirst({
          where: {
            organizationId,
            normalizedEmail,
            id: { not: id },
            deletedAt: null,
          },
        });
        if (existing) {
          throw new ConflictException(
            `Another lead with email "${dto.businessEmail}" already exists.`,
          );
        }
      }
    }

    if (dto.website !== undefined || dto.businessEmail !== undefined) {
      data.normalizedDomain = this.normalizeDomain(dto.website, dto.businessEmail);
    }

    if (dto.businessName !== undefined) {
      data.normalizedBusinessName = this.normalizeBusinessName(dto.businessName);
    }

    return this.prisma.lead.update({
      where: { id },
      data,
    });
  }

  async remove(id: string, orgId?: string) {
    await this.findOne(id, orgId);

    return this.prisma.lead.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isArchived: true,
      },
    });
  }
}
