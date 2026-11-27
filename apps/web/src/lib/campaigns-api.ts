import { apiClient } from './api';
import { Lead } from './leads-api';

export interface EmailLog {
  id: string;
  campaignId: string | null;
  leadId: string | null;
  fromEmail: string;
  toEmail: string;
  subject: string;
  body: string;
  trackingId: string;
  status: 'PENDING' | 'QUEUED' | 'SENT' | 'DELIVERED' | 'BOUNCED' | 'OPENED' | 'CLICKED' | 'REPLIED' | 'FAILED';
  errorMessage?: string | null;
  sentAt?: string | null;
  openedAt?: string | null;
  createdAt: string;
  lead?: Lead | null;
}

export interface Campaign {
  id: string;
  name: string;
  description?: string | null;
  status: 'DRAFT' | 'REVIEW' | 'APPROVED' | 'SCHEDULED' | 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED' | 'FAILED';
  dailyLimit: number;
  smtpAccountId?: string | null;
  createdAt: string;
  smtpAccount?: {
    displayName: string;
    fromEmail: string;
  } | null;
  emailLogs?: EmailLog[];
  _count?: {
    emailLogs: number;
  };
}

export interface CreateCampaignPayload {
  name: string;
  description?: string;
  smtpAccountId?: string;
  aiPromptGuide?: string;
  dailyLimit?: number;
  leadIds: string[];
}

export async function getCampaigns(): Promise<Campaign[]> {
  const res = await apiClient.get<Campaign[]>('/campaigns');
  return res.data;
}

export async function getCampaign(id: string): Promise<Campaign> {
  const res = await apiClient.get<Campaign>(`/campaigns/${id}`);
  return res.data;
}

export async function createCampaign(payload: CreateCampaignPayload): Promise<Campaign> {
  const res = await apiClient.post<Campaign>('/campaigns', payload);
  return res.data;
}

export async function generateCampaignDrafts(campaignId: string): Promise<{ message: string; generatedCount: number }> {
  const res = await apiClient.post<{ message: string; generatedCount: number }>(`/campaigns/${campaignId}/generate-drafts`);
  return res.data;
}

export async function updateEmailDraft(emailLogId: string, payload: { subject: string; body: string }): Promise<EmailLog> {
  const res = await apiClient.patch<EmailLog>(`/campaigns/emails/${emailLogId}`, payload);
  return res.data;
}

export async function sendCampaign(campaignId: string): Promise<{
  sentCount: number;
  blockedCount: number;
  failedCount: number;
  remainingDailyLimit: number;
}> {
  const res = await apiClient.post(`/campaigns/${campaignId}/send`);
  return res.data;
}
