import { apiGet, apiPost } from './api.service';

export interface LeadStatsDto {
  totalLeads: number;
  leadsWithEmail: number;
  leadsWithPhone: number;
  leadsWithWebsite: number;
  recentLeads?: any[];
}

export const dashboardService = {
  async getOverview() {
    return apiGet<any>('/dashboard/overview');
  },

  async getLeadStats() {
    return apiGet<LeadStatsDto>('/leads/stats');
  },

  async getMlOverview() {
    return apiGet<any>('/ml/overview');
  },

  async trainModels() {
    return apiPost<any>('/ml/train', {});
  },

  async clusterLeads(k = 4) {
    return apiPost<any>(`/ml/cluster?k=${k}`, {});
  },

  async runPlayground(payload: {
    algorithm: string;
    features?: number[];
    text?: string;
  }) {
    return apiPost<any>('/ml/playground/run', payload);
  },
};
