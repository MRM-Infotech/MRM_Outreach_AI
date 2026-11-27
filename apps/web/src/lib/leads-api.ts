import { apiClient } from './api';

export interface Lead {
  id: string;
  organizationId: string;
  businessName: string;
  normalizedBusinessName: string;
  website: string | null;
  normalizedDomain: string | null;
  facebookUrl: string | null;
  businessCategory: string | null;
  location: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  postalCode: string | null;
  businessPhone: string | null;
  businessEmail: string | null;
  normalizedEmail: string | null;
  problem: string | null;
  aiSummary: string | null;
  rating: string | null;
  status: 'NEW' | 'READY' | 'ANALYZED' | 'QUALIFIED' | 'CONTACTED' | 'REPLIED' | 'CONVERTED' | 'NOT_INTERESTED' | 'INVALID';
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LeadsResponse {
  data: Lead[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface LeadFormData {
  businessName: string;
  businessEmail?: string;
  website?: string;
  facebookUrl?: string;
  businessPhone?: string;
  businessCategory?: string;
  location?: string;
  problem?: string;
  status?: Lead['status'];
}

export interface ImportPreviewRow {
  rowNumber: number;
  data: {
    businessName: string;
    businessEmail?: string;
    website?: string;
    facebookUrl?: string;
    businessPhone?: string;
    businessCategory?: string;
    location?: string;
    problem?: string;
  };
  status: 'NEW' | 'DUPLICATE_DB' | 'DUPLICATE_FILE' | 'INVALID';
  reason?: string;
  existingLeadId?: string;
  normalizedEmail?: string | null;
  normalizedDomain?: string | null;
}

export interface CsvPreviewResponse {
  totalRows: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  detectedHeaders: string[];
  rows: ImportPreviewRow[];
}

export interface CommitImportResponse {
  importedCount: number;
  skippedCount: number;
  updatedCount: number;
  failedRows: { rowNumber: number; reason: string }[];
}

export async function getLeads(params?: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<LeadsResponse> {
  const response = await apiClient.get<LeadsResponse>('/leads', { params });
  return response.data;
}

export async function getLead(id: string): Promise<Lead> {
  const response = await apiClient.get<Lead>(`/leads/${id}`);
  return response.data;
}

export async function createLead(data: LeadFormData): Promise<Lead> {
  const response = await apiClient.post<Lead>('/leads', data);
  return response.data;
}

export async function updateLead(id: string, data: Partial<LeadFormData>): Promise<Lead> {
  const response = await apiClient.patch<Lead>(`/leads/${id}`, data);
  return response.data;
}

export async function deleteLead(id: string): Promise<Lead> {
  const response = await apiClient.delete<Lead>(`/leads/${id}`);
  return response.data;
}

export async function previewCsvImport(file: File): Promise<CsvPreviewResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiClient.post<CsvPreviewResponse>('/leads/import/preview', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
}

export async function commitCsvImport(payload: {
  duplicateStrategy: 'SKIP' | 'UPDATE_EMPTY';
  rows: ImportPreviewRow[];
}): Promise<CommitImportResponse> {
  const response = await apiClient.post<CommitImportResponse>('/leads/import/commit', payload);
  return response.data;
}

export interface LeadActivity {
  id: string;
  leadId: string;
  type: 'NOTE' | 'STAGE_CHANGE' | 'EMAIL_SENT' | 'CALL' | 'FOLLOW_UP';
  title: string;
  content: string | null;
  metadata?: any;
  dueDate: string | null;
  isCompleted: boolean;
  createdAt: string;
}

export interface CreateLeadActivityPayload {
  type: 'NOTE' | 'CALL' | 'FOLLOW_UP';
  title: string;
  content?: string;
  dueDate?: string;
}

export async function updateLeadStage(id: string, status: Lead['status']): Promise<Lead> {
  const response = await apiClient.patch<Lead>(`/leads/${id}/stage`, { status });
  return response.data;
}

export async function getLeadActivities(leadId: string): Promise<LeadActivity[]> {
  const response = await apiClient.get<LeadActivity[]>(`/leads/${leadId}/activities`);
  return response.data;
}

export async function createLeadActivity(leadId: string, payload: CreateLeadActivityPayload): Promise<LeadActivity> {
  const response = await apiClient.post<LeadActivity>(`/leads/${leadId}/activities`, payload);
  return response.data;
}

export async function toggleActivityComplete(activityId: string): Promise<LeadActivity> {
  const response = await apiClient.patch<LeadActivity>(`/leads/activities/${activityId}/toggle`);
  return response.data;
}
