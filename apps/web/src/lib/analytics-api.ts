import apiClient from './api';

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

export interface AnalyticsData {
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

export async function fetchAnalyticsData(): Promise<AnalyticsData> {
  const { data } = await apiClient.get<AnalyticsData>('/usage/analytics');
  return data;
}
