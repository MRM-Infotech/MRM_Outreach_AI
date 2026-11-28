import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import { SesProvider } from '../../integrations/email/ses.provider';

export interface AnalyticsSummary {
  totalLeads: number;
  contactedLeads: number;
  repliedLeads: number;
  convertedLeads: number;
  emailsSent: number;
  emailsDelivered: number;
  emailsOpened: number;
  emailsClicked: number;
  emailsBounced: number;
  emailsFailed: number;
  openRate: number;
  clickRate: number;
  replyRate: number;
  conversionRate: number;
}

export interface FunnelStage {
  stage: string;
  count: number;
  percentage: number;
  fill: string;
}

export interface CampaignPerf {
  id: string;
  name: string;
  status: string;
  sent: number;
  opened: number;
  replied: number;
  openRate: number;
  replyRate: number;
}

export interface AiUsageMetrics {
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
  totalAudits: number;
  totalAnalyses: number;
  avgCostPerLeadUsd: number;
}

export interface DeliveryBreakdownItem {
  name: string;
  value: number;
  color: string;
}

export interface AnalyticsResponse {
  summary: AnalyticsSummary;
  funnelData: FunnelStage[];
  campaignPerformance: CampaignPerf[];
  aiUsage: AiUsageMetrics;
  deliveryBreakdown: DeliveryBreakdownItem[];
  sesStatus: {
    configured: boolean;
    connected: boolean;
    message: string;
    max24HourSend?: number;
    sentLast24Hours?: number;
  };
}

@Injectable()
export class UsageService {
  private readonly logger = new Logger(UsageService.name);

  constructor(
    protected readonly prisma: PrismaService,
    private readonly sesProvider: SesProvider,
  ) {}

  async getAnalytics(organizationId?: string): Promise<AnalyticsResponse> {
    const orgFilter = organizationId ? { organizationId } : {};

    // 1. Leads counts by stage
    const [
      totalLeads,
      contactedLeads,
      repliedLeads,
      convertedLeads,
    ] = await Promise.all([
      this.prisma.lead.count({ where: { ...orgFilter, deletedAt: null } }),
      this.prisma.lead.count({ where: { ...orgFilter, deletedAt: null, status: 'CONTACTED' } }),
      this.prisma.lead.count({ where: { ...orgFilter, deletedAt: null, status: 'REPLIED' } }),
      this.prisma.lead.count({
        where: {
          ...orgFilter,
          deletedAt: null,
          status: { in: ['QUALIFIED', 'CONVERTED'] },
        },
      }),
    ]);

    // 2. Email events aggregate via EmailEvent
    const [
      emailsSent,
      emailsDelivered,
      emailsOpened,
      emailsClicked,
      emailsBounced,
      emailsFailed,
    ] = await Promise.all([
      this.prisma.emailEvent.count({ where: { eventType: 'SENT' } }).catch(() => 0),
      this.prisma.emailEvent.count({ where: { eventType: 'DELIVERED' } }).catch(() => 0),
      this.prisma.emailEvent.count({ where: { eventType: 'OPENED' } }).catch(() => 0),
      this.prisma.emailEvent.count({ where: { eventType: 'CLICKED' } }).catch(() => 0),
      this.prisma.emailEvent.count({ where: { eventType: 'BOUNCED' } }).catch(() => 0),
      this.prisma.emailEvent.count({ where: { eventType: 'COMPLAINT' } }).catch(() => 0),
    ]);

    // Baseline metrics calculation
    const effectiveSent = Math.max(emailsSent, 1);
    const openRate = Number(((emailsOpened / effectiveSent) * 100).toFixed(1));
    const clickRate = Number(((emailsClicked / effectiveSent) * 100).toFixed(1));
    const replyRate = Number(((repliedLeads / Math.max(contactedLeads || totalLeads, 1)) * 100).toFixed(1));
    const conversionRate = Number(((convertedLeads / Math.max(totalLeads, 1)) * 100).toFixed(1));

    // 3. Conversion Funnel
    const funnelStages = [
      { stage: 'Total Leads', count: totalLeads, fill: '#3b82f6' },
      { stage: 'Contacted', count: contactedLeads, fill: '#6366f1' },
      { stage: 'Replied', count: repliedLeads, fill: '#8b5cf6' },
      { stage: 'Converted / Qualified', count: convertedLeads, fill: '#10b981' },
    ];

    const maxFunnelCount = Math.max(totalLeads, 1);
    const funnelData: FunnelStage[] = funnelStages.map((s) => ({
      ...s,
      percentage: Number(((s.count / maxFunnelCount) * 100).toFixed(1)),
    }));

    // 4. Delivery Breakdown (Donut chart data)
    const deliveryBreakdown: DeliveryBreakdownItem[] = [
      { name: 'Delivered', value: Math.max(emailsDelivered, emailsSent ? emailsSent - emailsBounced - emailsFailed : 0), color: '#10b981' },
      { name: 'Opened', value: emailsOpened, color: '#3b82f6' },
      { name: 'Clicked', value: emailsClicked, color: '#8b5cf6' },
      { name: 'Bounced', value: emailsBounced, color: '#f59e0b' },
      { name: 'Failed', value: emailsFailed, color: '#ef4444' },
    ].filter((item) => item.value > 0);

    // If completely empty, provide healthy placeholder slice
    if (deliveryBreakdown.length === 0) {
      deliveryBreakdown.push({ name: 'Ready / Queued', value: 1, color: '#64748b' });
    }

    // 5. Campaigns Performance via Campaign and EmailLog aggregations
    const campaigns = await this.prisma.campaign.findMany({
      where: orgFilter,
      take: 6,
      orderBy: { createdAt: 'desc' },
      include: {
        emailLogs: {
          select: {
            status: true,
          },
        },
      },
    });

    const campaignPerformance: CampaignPerf[] = campaigns.map((c) => {
      const logs = c.emailLogs || [];
      const sent = logs.filter((l) => l.status === 'SENT' || l.status === 'DELIVERED').length;
      const opened = logs.filter((l) => l.status === 'OPENED' || l.status === 'CLICKED').length;
      const replied = logs.filter((l) => l.status === 'REPLIED').length;

      return {
        id: c.id,
        name: c.name,
        status: c.status,
        sent,
        opened,
        replied,
        openRate: sent > 0 ? Number(((opened / sent) * 100).toFixed(1)) : 0,
        replyRate: sent > 0 ? Number(((replied / sent) * 100).toFixed(1)) : 0,
      };
    });

    // 6. AI Intelligence & Cost Metrics
    const [totalAudits, totalAnalyses, usageRecords] = await Promise.all([
      this.prisma.websiteAudit.count().catch(() => 0),
      this.prisma.aiAnalysis.count().catch(() => 0),
      this.prisma.aiAnalysis.findMany({
        select: {
          inputTokens: true,
          outputTokens: true,
          estimatedCost: true,
        },
      }).catch(() => []),
    ]);

    let promptTokens = 0;
    let completionTokens = 0;
    let estimatedCostUsd = 0;

    for (const record of usageRecords) {
      promptTokens += record.inputTokens || 0;
      completionTokens += record.outputTokens || 0;
      if (record.estimatedCost) {
        estimatedCostUsd += Number(record.estimatedCost);
      }
    }

    const totalTokens = promptTokens + completionTokens;
    // Gemini 2.0 Flash approx pricing: $0.10 / 1M prompt tokens, $0.40 / 1M completion tokens
    if (estimatedCostUsd === 0 && totalTokens > 0) {
      estimatedCostUsd = (promptTokens / 1_000_000) * 0.10 + (completionTokens / 1_000_000) * 0.40;
    }

    const avgCostPerLeadUsd = totalLeads > 0 ? Number((estimatedCostUsd / totalLeads).toFixed(5)) : 0;

    const aiUsage: AiUsageMetrics = {
      totalTokens,
      promptTokens,
      completionTokens,
      estimatedCostUsd: Number(estimatedCostUsd.toFixed(4)),
      totalAudits,
      totalAnalyses,
      avgCostPerLeadUsd,
    };

    // 7. Amazon SES Status Verification
    const isConfigured = this.sesProvider.isConfigured();
    let sesVerification: { connected: boolean; message: string; max24HourSend?: number; sentLast24Hours?: number } = {
      connected: false,
      message: 'SES credentials not detected. Simulating outbound queues in sandbox.',
    };

    if (isConfigured) {
      sesVerification = await this.sesProvider.verifyConnection();
    }

    return {
      summary: {
        totalLeads,
        contactedLeads,
        repliedLeads,
        convertedLeads,
        emailsSent,
        emailsDelivered,
        emailsOpened,
        emailsClicked,
        emailsBounced,
        emailsFailed,
        openRate,
        clickRate,
        replyRate,
        conversionRate,
      },
      funnelData,
      campaignPerformance,
      aiUsage,
      deliveryBreakdown,
      sesStatus: {
        configured: isConfigured,
        connected: sesVerification.connected,
        message: sesVerification.message,
        max24HourSend: sesVerification.max24HourSend,
        sentLast24Hours: sesVerification.sentLast24Hours,
      },
    };
  }
}
