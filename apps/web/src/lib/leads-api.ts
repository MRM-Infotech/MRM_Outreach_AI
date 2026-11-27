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
