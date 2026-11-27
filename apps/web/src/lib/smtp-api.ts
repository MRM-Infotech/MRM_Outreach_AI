import { apiClient } from './api';

export interface SmtpAccount {
  id: string;
  displayName: string;
  fromName: string;
  fromEmail: string;
  replyToEmail?: string | null;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  dailyLimit: number;
  usedToday: number;
  isActive: boolean;
  lastUsedAt?: string | null;
  createdAt: string;
}

export interface CreateSmtpAccountPayload {
  displayName: string;
  fromName: string;
  fromEmail: string;
  replyToEmail?: string;
  host: string;
  port: number;
  secure?: boolean;
  username: string;
  password: string;
  dailyLimit?: number;
}

export async function getSmtpAccounts(): Promise<SmtpAccount[]> {
  const res = await apiClient.get<SmtpAccount[]>('/smtp-accounts');
  return res.data;
}

export async function createSmtpAccount(payload: CreateSmtpAccountPayload): Promise<SmtpAccount> {
  const res = await apiClient.post<SmtpAccount>('/smtp-accounts', payload);
  return res.data;
}

export async function deleteSmtpAccount(id: string): Promise<void> {
  await apiClient.delete(`/smtp-accounts/${id}`);
}

export async function testSmtpConnection(id: string): Promise<{ success: boolean; message: string }> {
  const res = await apiClient.post<{ success: boolean; message: string }>(`/smtp-accounts/${id}/test`);
  return res.data;
}
