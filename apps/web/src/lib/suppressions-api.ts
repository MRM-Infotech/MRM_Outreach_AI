import apiClient from './api';

export interface SuppressionEntry {
  id: string;
  email: string;
  normalizedEmail: string;
  reason: 'UNSUBSCRIBED' | 'HARD_BOUNCE' | 'COMPLAINT' | 'MANUAL';
  source?: string | null;
  details?: string | null;
  createdAt: string;
}

export interface SuppressionsStats {
  total: number;
  unsubscribed: number;
  bounced: number;
  complaints: number;
  domains: number;
}

export interface SuppressionsResponse {
  entries: SuppressionEntry[];
  stats: SuppressionsStats;
}

export async function getSuppressions(search?: string, reason?: string): Promise<SuppressionsResponse> {
  const params: any = {};
  if (search) params.search = search;
  if (reason) params.reason = reason;
  const { data } = await apiClient.get<SuppressionsResponse>('/suppressions', { params });
  return data;
}

export async function addSuppression(payload: {
  email: string;
  reason?: 'UNSUBSCRIBED' | 'HARD_BOUNCE' | 'COMPLAINT' | 'MANUAL';
  notes?: string;
}): Promise<SuppressionEntry> {
  const { data } = await apiClient.post<SuppressionEntry>('/suppressions', payload);
  return data;
}

export async function addBulkSuppressions(payload: {
  entries: string[];
  reason?: 'UNSUBSCRIBED' | 'HARD_BOUNCE' | 'COMPLAINT' | 'MANUAL';
  notes?: string;
}): Promise<{ addedCount: number; skippedCount: number }> {
  const { data } = await apiClient.post('/suppressions/bulk', payload);
  return data;
}

export async function deleteSuppression(id: string): Promise<void> {
  await apiClient.delete(`/suppressions/${id}`);
}
