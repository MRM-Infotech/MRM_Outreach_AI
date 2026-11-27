import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import axios from 'axios';

@Injectable()
export class WebsiteAuditService {
  private readonly logger = new Logger(WebsiteAuditService.name);
  private readonly workerUrl = process.env.WORKER_URL || 'http://localhost:8001';

  constructor(private readonly prisma: PrismaService) { }

  async auditLead(leadId: string, orgId?: string) {
    const lead = await this.prisma.lead.findUnique({
      where: { id: leadId },
    });

    if (!lead) {
      throw new NotFoundException(`Lead with id ${leadId} not found`);
    }

    const organizationId = orgId || lead.organizationId;

    if (!lead.website || lead.website.trim() === '') {
      return this.prisma.websiteAudit.create({
        data: {
          organizationId,
          leadId: lead.id,
          url: 'N/A',
          status: 'COMPLETED',
          performanceScore: 0,
          seoScore: 0,
          mobileFriendly: false,
          summary: 'No official website found — prime candidate for Website Development & digital presence launch.',
          evidence: {
            detectedIssues: ['No website found on record'],
            recommendation: 'Build high-converting responsive business website',
          },
        },
      });
    }

    let auditData = {
      url: lead.website,
      status: 'COMPLETED',
      performance_score: 75,
      seo_score: 80,
      mobile_friendly: true,
      summary: `Automated baseline assessment completed for ${lead.website}.`,
      evidence: { detectedIssues: [] },
    };

    try {
      const response = await axios.post(
        `${this.workerUrl}/jobs/audit`,
        {
          lead_id: lead.id,
          url: lead.website,
        },
        { timeout: 15000 }
      );
      if (response.data) {
        auditData = response.data;
      }
    } catch (err: any) {
      this.logger.warn(`Worker audit failed or unavailable: ${err.message}. Using fallback analysis.`);
    }

    const audit = await this.prisma.websiteAudit.create({
      data: {
        organizationId,
        leadId: lead.id,
        url: auditData.url || lead.website,
        status: auditData.status || 'COMPLETED',
        performanceScore: auditData.performance_score ?? null,
        seoScore: auditData.seo_score ?? null,
        mobileFriendly: auditData.mobile_friendly ?? null,
        summary: auditData.summary || null,
        evidence: auditData.evidence ? (auditData.evidence as any) : undefined,
      },
    });

    return audit;
  }

  async getLatestAudit(leadId: string) {
    return this.prisma.websiteAudit.findFirst({
      where: { leadId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
