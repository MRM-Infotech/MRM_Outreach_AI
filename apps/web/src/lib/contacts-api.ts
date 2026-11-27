import apiClient from './api';

export interface LeadContactItem {
  id: string;
  leadId: string;
  firstName: string;
  lastName?: string | null;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  jobTitle?: string | null;
  isPrimary: boolean;
  createdAt: string;
}

export interface CreateContactPayload {
  firstName: string;
  lastName?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  isPrimary?: boolean;
}

export async function getLeadContacts(leadId: string): Promise<LeadContactItem[]> {
  const { data } = await apiClient.get<LeadContactItem[]>(`/contacts/lead/${leadId}`);
  return data;
}

export async function createContact(
  leadId: string,
  payload: CreateContactPayload
): Promise<LeadContactItem> {
  const { data } = await apiClient.post<LeadContactItem>(`/contacts/lead/${leadId}`, payload);
  return data;
}

export async function updateContact(
  contactId: string,
  payload: Partial<CreateContactPayload>
): Promise<LeadContactItem> {
  const { data } = await apiClient.patch<LeadContactItem>(`/contacts/${contactId}`, payload);
  return data;
}

export async function setPrimaryContact(contactId: string): Promise<LeadContactItem> {
  const { data } = await apiClient.patch<LeadContactItem>(`/contacts/${contactId}/primary`);
  return data;
}

export async function deleteContact(contactId: string): Promise<void> {
  await apiClient.delete(`/contacts/${contactId}`);
}
