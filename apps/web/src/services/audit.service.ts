import { apiGet, apiPost } from './api.service';

export const auditService = {
  async listAudits() {
    return apiGet<any>('/ai-analysis');
  },

  async getLeadAudit(leadId: string) {
    return apiGet<any>(`/website-audit/lead/${encodeURIComponent(leadId)}`);
  },

  async runWebsiteAudit(leadId: string) {
    return apiPost<any>(
      `/website-audit/lead/${encodeURIComponent(leadId)}`,
      {},
      { timeoutMs: 30000 },
    );
  },

  async runAiAnalysis(leadId: string, forceFresh = true) {
    return apiPost<any>(
      `/ai-analysis/lead/${encodeURIComponent(leadId)}`,
      { forceFresh },
      { timeoutMs: 35000 },
    );
  },
};
