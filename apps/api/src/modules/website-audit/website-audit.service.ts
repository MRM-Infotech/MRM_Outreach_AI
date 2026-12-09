import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { PrismaService } from '../../prisma/prisma.service';
import { runRealWebsiteAudit } from './real-auditor.util';

export interface ScoreBreakdownItem {
  category: string;
  passed: boolean;
  pointsEarned: number;
  maxPoints: number;
  reason: string;
}

export interface WebsiteAuditResult {
  reachable: boolean;
  websiteHealthScore: number;
  outreachOpportunityScore: number;
  loadTimeMs: number;
  breakdown: ScoreBreakdownItem[];
  reviewSummary: string;
  titleScore: number;
  seoScore: number;
  performanceScore: number;
  hasHttps: boolean;
  mobileFriendly: boolean;
}

@Injectable()
export class WebsiteAuditService {
  private readonly logger = new Logger(WebsiteAuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async auditWebsite(rawUrl?: string | null): Promise<WebsiteAuditResult> {
    const breakdown: ScoreBreakdownItem[] = [];
    const trimmed = (rawUrl ?? '').trim();

    if (!trimmed) {
      return this.buildUnreachableResult('No website URL provided.');
    }

    const url = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const startTime = Date.now();

    try {
      const response = await axios.get<string>(url, {
        timeout: 8000,
        maxRedirects: 5,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        },
      });

      const loadTimeMs = Date.now() - startTime;
      const html = typeof response.data === 'string' ? response.data : '';
      const $ = cheerio.load(html);
      const finalUrl = (response.request?.res?.responseUrl as string | undefined) || url;

      // 1. HTTPS / SSL Check (15 pts)
      const isHttps = finalUrl.startsWith('https://');
      breakdown.push({
        category: 'SSL / HTTPS Security',
        passed: isHttps,
        pointsEarned: isHttps ? 15 : 0,
        maxPoints: 15,
        reason: isHttps ? 'Website uses secure HTTPS.' : 'Missing HTTPS (Not secure).',
      });

      // 2. Page Load Speed Check (15 pts)
      let speedPoints = 0;
      let speedReason = `Slow response time (${loadTimeMs}ms).`;
      if (loadTimeMs <= 1500) {
        speedPoints = 15;
        speedReason = `Fast response time (${loadTimeMs}ms).`;
      } else if (loadTimeMs <= 3000) {
        speedPoints = 8;
        speedReason = `Moderate response time (${loadTimeMs}ms).`;
      }
      breakdown.push({
        category: 'Page Speed',
        passed: speedPoints >= 8,
        pointsEarned: speedPoints,
        maxPoints: 15,
        reason: speedReason,
      });

      // 3. SEO Title Tag Check (15 pts)
      const title = $('title').text().trim();
      const hasGoodTitle = title.length >= 10 && title.length <= 70;
      const titlePoints = hasGoodTitle ? 15 : title.length > 0 ? 7 : 0;
      breakdown.push({
        category: 'SEO Title Tag',
        passed: hasGoodTitle,
        pointsEarned: titlePoints,
        maxPoints: 15,
        reason: hasGoodTitle
          ? `Optimized title found (${title.length} chars).`
          : title.length > 0
            ? `Title length not optimal (${title.length} chars).`
            : 'Missing <title> tag.',
      });

      // 4. Meta Description Check (15 pts)
      const metaDesc = $('meta[name="description"]').attr('content')?.trim() || '';
      const hasGoodMeta = metaDesc.length >= 50 && metaDesc.length <= 165;
      const metaPoints = hasGoodMeta ? 15 : metaDesc.length > 0 ? 7 : 0;
      breakdown.push({
        category: 'Meta Description',
        passed: hasGoodMeta,
        pointsEarned: metaPoints,
        maxPoints: 15,
        reason: hasGoodMeta
          ? `Good meta description (${metaDesc.length} chars).`
          : metaDesc.length > 0
            ? `Meta description too short/long (${metaDesc.length} chars).`
            : 'Missing meta description (Hurts Google CTR).',
      });

      // 5. H1 Heading Structure Check (10 pts)
      const h1Count = $('h1').length;
      const hasH1 = h1Count >= 1;
      const h1Points = hasH1 ? 10 : 0;
      breakdown.push({
        category: 'H1 Heading Structure',
        passed: hasH1,
        pointsEarned: h1Points,
        maxPoints: 10,
        reason: hasH1 ? `Found ${h1Count} H1 tag(s).` : 'No H1 heading found on homepage.',
      });

      // 6. Mobile Viewport Check (15 pts)
      const hasViewport = Boolean($('meta[name="viewport"]').attr('content'));
      breakdown.push({
        category: 'Mobile Responsiveness',
        passed: hasViewport,
        pointsEarned: hasViewport ? 15 : 0,
        maxPoints: 15,
        reason: hasViewport
          ? 'Mobile viewport meta tag configured.'
          : 'Missing viewport tag (Poor mobile experience).',
      });

      // 7. Contact / CTA Check (15 pts)
      const hasContact =
        $('a[href^="mailto:"]').length > 0 ||
        $('a[href^="tel:"]').length > 0 ||
        $('a[href*="contact"]').length > 0;
      breakdown.push({
        category: 'Contact & CTA Clarity',
        passed: hasContact,
        pointsEarned: hasContact ? 15 : 0,
        maxPoints: 15,
        reason: hasContact
          ? 'Clear contact/CTA links available.'
          : 'No clear contact or CTA link found.',
      });

      const websiteHealthScore = breakdown.reduce((sum, item) => sum + item.pointsEarned, 0);
      const outreachOpportunityScore = Math.max(15, Math.min(98, 100 - websiteHealthScore + 15));
      const failedItems = breakdown.filter((b) => !b.passed).map((b) => b.category);
      const reviewSummary =
        failedItems.length === 0
          ? 'Strong website with solid SEO & technical fundamentals.'
          : `Needs improvement in: ${failedItems.join(', ')}.`;

      const seoScore = Math.min(
        100,
        Math.round(((titlePoints + metaPoints + h1Points) / 40) * 100),
      );
      const performanceScore = Math.min(
        100,
        Math.round(((speedPoints + (isHttps ? 15 : 0) + (hasViewport ? 15 : 0)) / 45) * 100),
      );

      return {
        reachable: true,
        websiteHealthScore,
        outreachOpportunityScore,
        loadTimeMs,
        breakdown,
        reviewSummary,
        titleScore: titlePoints,
        seoScore,
        performanceScore,
        hasHttps: isHttps,
        mobileFriendly: hasViewport,
      };
    } catch (error: any) {
      this.logger.warn(`Audit failed for ${url}: ${error?.message || 'unreachable'}`);
      return this.buildUnreachableResult(
        `Website unreachable or down (${error?.message || 'timed out'}).`,
      );
    }
  }

  private buildUnreachableResult(reason: string): WebsiteAuditResult {
    return {
      reachable: false,
      websiteHealthScore: 0,
      outreachOpportunityScore: 10,
      loadTimeMs: 0,
      breakdown: [
        {
          category: 'Website Availability',
          passed: false,
          pointsEarned: 0,
          maxPoints: 100,
          reason,
        },
      ],
      reviewSummary: reason,
      titleScore: 0,
      seoScore: 0,
      performanceScore: 0,
      hasHttps: false,
      mobileFriendly: false,
    };
  }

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
    const [measured, liveAudit] = await Promise.all([
      runRealWebsiteAudit(lead.website),
      this.auditWebsite(lead.website),
    ]);

    const existingCustom =
      lead.customData && typeof lead.customData === 'object' && !Array.isArray(lead.customData)
        ? (lead.customData as Record<string, unknown>)
        : {};

    await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.updateMany({
        where: { id: lead.id, organizationId },
        data: {
          ...(!lead.businessEmail && measured.extractedEmails.length > 0
            ? {
                businessEmail: measured.extractedEmails[0],
                normalizedEmail: measured.extractedEmails[0].toLowerCase(),
              }
            : {}),
          customData: {
            ...existingCustom,
            websiteHealthScore: liveAudit.websiteHealthScore,
            scoreBreakdown: liveAudit.breakdown,
            auditReview: liveAudit.reviewSummary,
            lastAuditedAt: new Date().toISOString(),
          } as any,
        },
      }),
    );

    return this.prisma.withWorkspace(organizationId, (tx) =>
      tx.websiteAudit.create({
        data: {
          organizationId,
          leadId: lead.id,
          url: measured.url,
          status: measured.status,
          performanceScore: liveAudit.reachable
            ? liveAudit.performanceScore
            : measured.performanceScore,
          seoScore: liveAudit.reachable ? liveAudit.seoScore : measured.seoScore,
          mobileFriendly: liveAudit.reachable ? liveAudit.mobileFriendly : measured.mobileFriendly,
          summary: liveAudit.reviewSummary || measured.summary,
          evidence: {
            ...measured.evidence,
            websiteClass: measured.websiteClass,
            hasHttps: liveAudit.reachable ? liveAudit.hasHttps : measured.hasHttps,
            websiteHealthScore: liveAudit.websiteHealthScore,
            outreachOpportunityScore: liveAudit.outreachOpportunityScore,
            breakdown: liveAudit.breakdown,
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
