import apiClient from './api';

export interface StudioDraftItem {
  id: string;
  toEmail: string;
  subject: string;
  body: string;
  status: string;
  metadata?: any;
  createdAt: string;
  updatedAt: string;
  lead?: {
    id: string;
    businessName: string;
    businessEmail: string | null;
    website: string | null;
    location: string | null;
    businessCategory: string | null;
    problem: string | null;
    aiSummary: string | null;
    status: string;
    aiAnalyses?: Array<{
      businessSummary: string | null;
      identifiedProblems: string[] | null;
      suggestedServices: string[] | null;
      recommendedApproach: string | null;
      confidenceScore: number | null;
    }>;
  };
  campaign?: {
    id: string;
    name: string;
    status: string;
  };
}

export async function getStudioDrafts(status?: string, search?: string): Promise<StudioDraftItem[]> {
  const params: any = {};
  if (status) params.status = status;
  if (search) params.search = search;
  const { data } = await apiClient.get<StudioDraftItem[]>('/email-drafts', { params });
  return data;
}

export async function updateStudioDraft(
  id: string,
  payload: { subject?: string; body?: string; approvalStatus?: string }
): Promise<StudioDraftItem> {
  const { data } = await apiClient.patch<StudioDraftItem>(`/email-drafts/${id}`, payload);
  return data;
}

export async function approveStudioDraft(id: string): Promise<StudioDraftItem> {
  const { data } = await apiClient.post<StudioDraftItem>(`/email-drafts/${id}/approve`);
  return data;
}

export async function rejectStudioDraft(id: string): Promise<StudioDraftItem> {
  const { data } = await apiClient.post<StudioDraftItem>(`/email-drafts/${id}/reject`);
  return data;
}

export async function regenerateStudioDraft(
  id: string,
  customPromptGuide?: string
): Promise<StudioDraftItem> {
  const { data } = await apiClient.post<StudioDraftItem>(`/email-drafts/${id}/regenerate`, {
    customPromptGuide,
  });
  return data;
}

export async function sendTestEmail(payload: {
  smtpAccountId: string;
  toEmail: string;
  subject: string;
  body: string;
  leadId?: string;
}): Promise<any> {
  const { data } = await apiClient.post('/email-drafts/send-test', payload);
  return data;
}
