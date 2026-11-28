import apiClient from './api';

export interface DashboardOverview {
  kpis: {
    totalLeads: number;
    newLeads: number;
    qualifiedLeads: number;
    contactedLeads: number;
    repliedLeads: number;
    convertedLeads: number;
    totalCampaigns: number;
    emailsSent: number;
    emailsOpened: number;
    openRate: number;
  };
  pipelineChart: Array<{
    stage: string;
    count: number;
  }>;
  recentActivities: Array<{
    id: string;
    type: string;
    title: string;
    description: string | null;
    createdAt: string;
    lead?: {
      id: string;
      businessName: string;
      status: string;
    };
  }>;
}

export interface QuickSearchResult {
  leads: Array<{
    id: string;
    businessName: string;
    businessEmail: string | null;
    location: string | null;
    businessCategory: string | null;
    status: string;
  }>;
  campaigns: Array<{
    id: string;
    name: string;
    status: string;
    dailyLimit: number;
  }>;
}

export async function getDashboardOverview(): Promise<DashboardOverview> {
  const { data } = await apiClient.get<DashboardOverview>('/dashboard/overview');
  return data;
}

export async function globalQuickSearch(query: string): Promise<QuickSearchResult> {
  const { data } = await apiClient.get<QuickSearchResult>('/dashboard/search', {
    params: { q: query },
  });
  return data;
}
