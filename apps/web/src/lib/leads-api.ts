import { apiClient } from './api';

export interface ScoreBreakdownItem {
  category: string;
  passed: boolean;
  pointsEarned: number;
  maxPoints: number;
  reason: string;
}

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
  emailStatus?: 'VALID' | 'INVALID' | 'RISKY' | 'UNKNOWN' | null;
  emailReasonCode?: string | null;
  emailSuggestion?: string | null;
  problem: string | null;
  aiSummary: string | null;
  rating: string | null;
  websiteHealthScore?: number | null;
  predictionScore?: number | null;
  scoreBreakdown?: ScoreBreakdownItem[] | null;
  auditReview?: string | null;
  lastAuditedAt?: string | null;
  customData?: Record<string, any> | null;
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
  validationErrors?: string[];
  duplicateStatus?: 'NEW' | 'EXACT_EMAIL' | 'DOMAIN_MATCH' | 'NAME_MATCH';
  existingLeadId?: string;
  status?: 'NEW' | 'DUPLICATE_DB' | 'DUPLICATE_FILE' | 'INVALID';
  reason?: string;
}

export interface CsvPreviewResponse {
  totalRows: number;
  validRowsCount: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  errorCount: number;
  headers: string[];
  fieldMapping: Record<string, string>;
  previewRows: ImportPreviewRow[];
  rows: ImportPreviewRow[];
}

export interface CommitImportResponse {
  success: boolean;
  importedCount: number;
  skippedCount: number;
  updatedCount: number;
  failedRows?: any[];
}

export interface FilterOptionsResponse {
  categories: string[];
  locations: string[];
}

export async function getLeads(params?: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  category?: string;
  location?: string;
  hasEmail?: string;
  hasWebsite?: string;
}): Promise<LeadsResponse> {
  const response = await apiClient.get<LeadsResponse>('/leads', { params });
  return response.data;
}

export async function getLeadFilterOptions(): Promise<FilterOptionsResponse> {
  const response = await apiClient.get<FilterOptionsResponse>('/leads/filters/options');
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

export async function deleteLead(id: string): Promise<void> {
  await apiClient.delete(`/leads/${id}`);
}

export async function bulkUpdateLeadStatus(
  leadIds: string[],
  status: Lead['status']
): Promise<{ updatedCount: number }> {
  const response = await apiClient.post<{ updatedCount: number }>('/leads/bulk/status', {
    leadIds,
    status,
  });
  return response.data;
}

export async function bulkDeleteLeads(leadIds: string[]): Promise<{ deletedCount: number }> {
  const response = await apiClient.post<{ deletedCount: number }>('/leads/bulk/delete', {
    leadIds,
  });
  return response.data;
}

export async function exportLeadsCsv(params?: {
  leadIds?: string[];
  search?: string;
  status?: string;
  category?: string;
  location?: string;
  hasEmail?: string;
  hasWebsite?: string;
}): Promise<void> {
  const queryParams: any = { ...params };
  if (params?.leadIds && params.leadIds.length > 0) {
    queryParams.leadIds = params.leadIds.join(',');
  }

  const response = await apiClient.get('/leads/export', {
    params: queryParams,
    responseType: 'blob',
  });

  const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `mrm-outreach-leads-${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function previewCsvImport(file: File): Promise<CsvPreviewResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiClient.post<any>('/leads/import/preview', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  const res = response.data;
  const rows = res.rows || res.previewRows || [];
  const validCount = res.validCount ?? res.validRowsCount ?? rows.filter((r: any) => r.status === 'NEW' || !r.validationErrors?.length).length;
  const invalidCount = res.invalidCount ?? res.errorCount ?? 0;

  return {
    ...res,
    rows,
    previewRows: rows,
    validCount,
    validRowsCount: validCount,
    invalidCount,
  };
}

export async function uploadCsvPreview(file: File): Promise<CsvPreviewResponse> {
  return previewCsvImport(file);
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
