import { leadsListResponseSchema } from '@/contracts';
import { apiDelete, apiDownload, apiGet, apiPost } from './api.service';

export interface DiscoverLeadsPayload {
  niche: string;
  location: string;
  prompt?: string;
  limit?: number;
}

export const leadsService = {
  async list(params: Record<string, string | number | undefined>) {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && String(v).trim() !== '') {
        query.set(k, String(v).trim());
      }
    }
    return apiGet(`/leads?${query.toString()}`, leadsListResponseSchema);
  },

  async getStats() {
    return apiGet<{
      totalLeads: number;
      leadsWithEmail: number;
      leadsWithPhone: number;
      leadsWithWebsite: number;
    }>('/leads/stats');
  },

  async discover(payload: DiscoverLeadsPayload) {
    return apiPost<{
      provider?: string;
      totalFound: number;
      totalSaved: number;
      duplicatesSkipped?: number;
      leads: any[];
    }>('/leads/discover', payload, { timeoutMs: 45000 });
  },

  async validateEmails(leadIds: string[]) {
    return apiPost<{ checked: number; summary: Record<string, number> }>(
      '/leads/validate-emails',
      { leadIds },
    );
  },

  async remove(id: string) {
    return apiDelete(`/leads/${encodeURIComponent(id)}`);
  },

  async exportFile(
    format: 'xlsx' | 'csv',
    filters?: { niche?: string; location?: string; search?: string },
  ) {
    const query = new URLSearchParams({ format });
    if (filters?.niche?.trim()) query.set('niche', filters.niche.trim());
    if (filters?.location?.trim()) query.set('location', filters.location.trim());
    if (filters?.search?.trim()) query.set('search', filters.search.trim());
    return apiDownload(`/leads/export?${query.toString()}`, `mrm-leads-${Date.now()}.${format}`);
  },
};
