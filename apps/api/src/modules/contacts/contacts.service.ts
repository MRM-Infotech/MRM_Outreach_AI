import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateContactDto, UpdateContactDto } from './dto/contact.dto';

@Injectable()
export class ContactsService {
  private readonly logger = new Logger(ContactsService.name);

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

  async findByLead(leadId: string, orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);

    const lead = await this.prisma.lead.findFirst({
      where: { id: leadId, organizationId },
    });

    if (!lead) {
      throw new NotFoundException(`Lead with id ${leadId} not found`);
    }

    return this.prisma.leadContact.findMany({
      where: { leadId, organizationId },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
  }

  async create(leadId: string, dto: CreateContactDto, orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);

    const lead = await this.prisma.lead.findFirst({
      where: { id: leadId, organizationId },
    });

    if (!lead) {
      throw new NotFoundException(`Lead with id ${leadId} not found`);
    }

    const fullName =
      dto.fullName?.trim() ||
      `${dto.firstName.trim()} ${dto.lastName?.trim() || ''}`.trim();

    return this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.leadContact.updateMany({
          where: { leadId, organizationId },
          data: { isPrimary: false },
        });
      }

      const contact = await tx.leadContact.create({
        data: {
          organizationId,
          leadId,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName?.trim() || null,
          fullName,
          email: dto.email?.trim() || null,
          normalizedEmail: dto.email ? dto.email.trim().toLowerCase() : null,
          phone: dto.phone?.trim() || null,
          jobTitle: dto.jobTitle?.trim() || null,
          isPrimary: Boolean(dto.isPrimary),
        },
      });

      await tx.leadActivity.create({
        data: {
          leadId,
          type: 'NOTE',
          title: `Added contact: ${fullName} (${dto.jobTitle || 'Decision Maker'})`,
          content: dto.email ? `Email: ${dto.email}, Phone: ${dto.phone || 'N/A'}` : undefined,
          isCompleted: true,
        },
      });

      return contact;
    });
  }

  async update(contactId: string, dto: UpdateContactDto, orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);

    const contact = await this.prisma.leadContact.findFirst({
      where: { id: contactId, organizationId },
    });

    if (!contact) {
      throw new NotFoundException(`Contact with id ${contactId} not found`);
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.leadContact.updateMany({
          where: { leadId: contact.leadId, organizationId },
          data: { isPrimary: false },
        });
      }

      const data: any = {};
      if (dto.firstName !== undefined) data.firstName = dto.firstName.trim();
      if (dto.lastName !== undefined) data.lastName = dto.lastName.trim();
      if (dto.fullName !== undefined) data.fullName = dto.fullName.trim();
      if (dto.email !== undefined) {
        data.email = dto.email.trim();
        data.normalizedEmail = dto.email.trim().toLowerCase();
      }
      if (dto.phone !== undefined) data.phone = dto.phone.trim();
      if (dto.jobTitle !== undefined) data.jobTitle = dto.jobTitle.trim();
      if (dto.isPrimary !== undefined) data.isPrimary = dto.isPrimary;

      return tx.leadContact.update({
        where: { id: contactId },
        data,
      });
    });
  }

  async setPrimary(contactId: string, orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);

    const contact = await this.prisma.leadContact.findFirst({
      where: { id: contactId, organizationId },
    });

    if (!contact) {
      throw new NotFoundException(`Contact with id ${contactId} not found`);
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.leadContact.updateMany({
        where: { leadId: contact.leadId, organizationId },
        data: { isPrimary: false },
      });

      return tx.leadContact.update({
        where: { id: contactId },
        data: { isPrimary: true },
      });
    });
  }

  async remove(contactId: string, orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);

    const contact = await this.prisma.leadContact.findFirst({
      where: { id: contactId, organizationId },
    });

    if (!contact) {
      throw new NotFoundException(`Contact with id ${contactId} not found`);
    }

    return this.prisma.leadContact.delete({
      where: { id: contactId },
    });
  }
}
