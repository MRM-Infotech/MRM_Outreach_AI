import { apiGet, apiPatch, apiPost } from './api.service';

export interface CreateCampaignPayload {
  name: string;
  description?: string;
  dailyLimit?: number;
  leadIds?: string[];
  filters?: {
    websiteClass?: string;
    includeRiskyEmails?: boolean;
    status?: string;
  };
}

export const campaignsService = {
  async list() {
    return apiGet<any>('/campaigns');
  },

  async getById(id: string) {
    return apiGet<any>(`/campaigns/${encodeURIComponent(id)}`);
  },

  async create(payload: CreateCampaignPayload) {
    return apiPost<any>('/campaigns', payload);
  },

  async generateDrafts(campaignId: string) {
    return apiPost<any>(
      `/campaigns/${encodeURIComponent(campaignId)}/generate-drafts`,
      {},
      { timeoutMs: 45000 },
    );
  },

  async start(campaignId: string) {
    return apiPost<any>(`/campaigns/${encodeURIComponent(campaignId)}/start`, {});
  },

  async pause(campaignId: string) {
    return apiPost<any>(`/campaigns/${encodeURIComponent(campaignId)}/pause`, {});
  },

  async listDrafts() {
    return apiGet<any>('/email-drafts');
  },

  async updateDraft(draftId: string, subject: string, body: string) {
    return apiPatch<any>(`/email-drafts/${encodeURIComponent(draftId)}`, { subject, body });
  },

  async approveDraft(draftId: string) {
    return apiPost<any>(`/email-drafts/${encodeURIComponent(draftId)}/approve`, {});
  },

  async rejectDraft(draftId: string) {
    return apiPost<any>(`/email-drafts/${encodeURIComponent(draftId)}/reject`, {});
  },

  async regenerateDraft(draftId: string, customPromptGuide?: string) {
    return apiPost<any>(
      `/email-drafts/${encodeURIComponent(draftId)}/regenerate`,
      { customPromptGuide },
      { timeoutMs: 30000 },
    );
  },
};
