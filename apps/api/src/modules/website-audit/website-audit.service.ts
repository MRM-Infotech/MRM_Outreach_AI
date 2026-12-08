import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { runRealWebsiteAudit } from './real-auditor.util';

@Injectable()
export class WebsiteAuditService {
  private readonly logger = new Logger(WebsiteAuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async auditLead(leadId: string, orgId?: string) {
    const lead = await this.prisma.lead.findFirst({
      where: orgId
        ? { id: leadId, organizationId: orgId, deletedAt: null }
        : { id: leadId, deletedAt: null },
    });

    if (!lead) {
      throw new NotFoundException(`Lead with id ${leadId} not found`);
    }

    const organizationId = orgId || lead.organizationId;
    const measured = await runRealWebsiteAudit(lead.website);

    if (!lead.businessEmail && measured.extractedEmails.length > 0) {
      await this.prisma.withWorkspace(organizationId, (tx) =>
        tx.lead.updateMany({
          where: { id: lead.id, organizationId },
          data: {
            businessEmail: measured.extractedEmails[0],
            normalizedEmail: measured.extractedEmails[0].toLowerCase(),
          },
        }),
      );
    }

    return this.prisma.withWorkspace(organizationId, (tx) =>
      tx.websiteAudit.create({
        data: {
          organizationId,
          leadId: lead.id,
          url: measured.url,
          status: measured.status,
          performanceScore: measured.performanceScore,
          seoScore: measured.seoScore,
          mobileFriendly: measured.mobileFriendly,
          summary: measured.summary,
          evidence: {
            ...measured.evidence,
            websiteClass: measured.websiteClass,
            hasHttps: measured.hasHttps,
          } as any,
        },
      }),
    );
  }

  async getLatestAudit(leadId: string, orgId?: string) {
    return this.prisma.websiteAudit.findFirst({
      where: orgId ? { leadId, organizationId: orgId } : { leadId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getAuditsForLead(leadId: string, orgId?: string) {
    return this.prisma.websiteAudit.findMany({
      where: orgId ? { leadId, organizationId: orgId } : { leadId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
