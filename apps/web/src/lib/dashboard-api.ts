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

export async function getDashboardOverview(): Promise<DashboardOverview> {
  const { data } = await apiClient.get<DashboardOverview>('/dashboard/overview');
  return data;
}
