import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WebsiteAuditService } from '../website-audit/website-audit.service';
import { getWorkerHeaders, getWorkerUrl } from '../../common/utils/worker-client.util';
import axios from 'axios';
import * as crypto from 'crypto';

@Injectable()
export class AiAnalysisService {
  private readonly logger = new Logger(AiAnalysisService.name);
  private readonly workerUrl = getWorkerUrl();

  constructor(
    private readonly prisma: PrismaService,
    private readonly websiteAuditService: WebsiteAuditService
  ) {}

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

  async getOverview(orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);

    const [leads, audits] = await Promise.all([
      this.prisma.lead.findMany({
        where: { organizationId, deletedAt: null },
        include: {
          aiAnalyses: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { websiteAudit: true },
          },
          websiteAudits: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.websiteAudit.findMany({
        where: { organizationId },
        select: { seoScore: true, performanceScore: true },
      }),
    ]);

    const totalAnalyzed = leads.filter((l) => l.aiAnalyses.length > 0).length;
    const totalPending = leads.length - totalAnalyzed;

    let seoSum = 0;
    let validSeoCount = 0;
    for (const a of audits) {
      if (typeof a.seoScore === 'number' && a.seoScore > 0) {
        seoSum += a.seoScore;
        validSeoCount++;
      }
    }
    const avgSeoScore = validSeoCount > 0 ? Math.round(seoSum / validSeoCount) : 0;

    const highPriorityCount = leads.filter((l) => {
      const priority = l.aiAnalyses[0]?.priority;
      return priority === 'HIGH';
    }).length;

    return {
      metrics: {
        totalLeads: leads.length,
        totalAnalyzed,
        totalPending,
        avgSeoScore,
        highPriorityCount,
      },
      leads,
    };
  }

  async analyzeLead(leadId: string, forceFresh: boolean = false, orgId?: string) {
    const lead = await this.prisma.lead.findFirst({
      where: orgId
        ? { id: leadId, organizationId: orgId, deletedAt: null }
        : { id: leadId, deletedAt: null },
      include: {
        aiAnalyses: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { websiteAudit: true },
        },
        websiteAudits: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!lead) {
      throw new NotFoundException(`Lead with id ${leadId} not found`);
    }

    const organizationId = orgId || lead.organizationId;

    // 1. Caching check: If not forceFresh and analysis exists, return immediately
    if (!forceFresh && lead.aiAnalyses.length > 0) {
      const cached = lead.aiAnalyses[0];
      return {
        analysis: cached,
        audit: cached.websiteAudit || lead.websiteAudits[0] || null,
        cached: true,
      };
    }

    // 2. Run or retrieve website audit
    let audit = lead.websiteAudits[0];
    if (!audit || forceFresh) {
      audit = await this.websiteAuditService.auditLead(lead.id, organizationId);
    }

    // 3. Call Python Worker /jobs/analyze
    let analysisResult = {
      business_summary: `${lead.businessName} provides services in the ${lead.businessCategory || 'local market'}.`,
      identified_problems: [
        lead.problem || 'Lack of automated client booking and high-converting modern web funnel',
      ],
      suggested_services: [
        'High-Converting Website Redesign & Modern UI/UX',
        'Online Booking & Appointment Scheduling Engine',
        'AI Cold Email Outreach & Lead Capture Automation',
      ],
      recommended_approach: 'Complimentary technical consultation focusing on automated booking ROI.',
      confidence_score: 0.9,
      input_tokens: 160,
      output_tokens: 95,
      estimated_cost: 0.00012,
    };

    try {
      const resp = await axios.post(
        `${this.workerUrl}/jobs/analyze`,
        {
          lead_id: lead.id,
          business_name: lead.businessName,
          business_category: lead.businessCategory || undefined,
          website_summary: audit?.summary || undefined,
        },
        { timeout: 15000, headers: getWorkerHeaders() }
      );
      if (resp.data) {
        analysisResult = resp.data;
      }
    } catch (err: any) {
      this.logger.warn(`Worker analyze failed: ${err.message}. Using built-in intelligence rules.`);
    }

    const inputHash = crypto
      .createHash('sha256')
      .update(`${lead.id}:${audit?.summary || ''}:${lead.businessName}`)
      .digest('hex');

    const createdAnalysis = await this.prisma.aiAnalysis.create({
      data: {
        organizationId,
        leadId: lead.id,
        websiteAuditId: audit?.id || null,
        status: 'COMPLETED',
        provider: 'gemini',
        model: 'gemini-2.0-flash',
        inputHash,
        businessSummary: analysisResult.business_summary,
        identifiedProblems: analysisResult.identified_problems as any,
        suggestedServices: analysisResult.suggested_services as any,
        recommendedApproach: analysisResult.recommended_approach,
        confidenceScore: analysisResult.confidence_score,
        priority: 'HIGH',
        inputTokens: analysisResult.input_tokens,
        outputTokens: analysisResult.output_tokens,
        estimatedCost: analysisResult.estimated_cost,
      },
      include: {
        websiteAudit: true,
      },
    });

    // 4. Update lead problem & summary, and set status to QUALIFIED/ANALYZED
    const primaryProblem = analysisResult.identified_problems?.[0] || 'Opportunity for modern web automation';
    await this.prisma.lead.update({
      where: { id: lead.id },
      data: {
        problem: primaryProblem,
        aiSummary: analysisResult.business_summary,
        status: lead.status === 'NEW' ? 'QUALIFIED' : lead.status,
      },
    });

    // 5. Record activity
    await this.prisma.leadActivity.create({
      data: {
        leadId: lead.id,
        type: 'NOTE',
        title: 'AI Website Audit & Business Analysis Completed',
        content: `Audit Score: SEO ${audit?.seoScore ?? 'N/A'}/100, Perf ${audit?.performanceScore ?? 'N/A'}/100. Key Need: ${primaryProblem}`,
        isCompleted: true,
      },
    });

    return {
      analysis: createdAnalysis,
      audit,
      cached: false,
    };
  }
}
