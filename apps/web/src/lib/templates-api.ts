import apiClient from './api';

export interface EmailTemplateItem {
  id: string;
  name: string;
  category: string;
  subject: string;
  body: string;
  variables: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function getTemplates(search?: string, category?: string): Promise<EmailTemplateItem[]> {
  const params: any = {};
  if (search) params.search = search;
  if (category) params.category = category;
  const { data } = await apiClient.get<EmailTemplateItem[]>('/email-templates', { params });
  return data;
}

export async function createTemplate(payload: {
  name: string;
  category?: string;
  subject: string;
  body: string;
  isActive?: boolean;
}): Promise<EmailTemplateItem> {
  const { data } = await apiClient.post<EmailTemplateItem>('/email-templates', payload);
  return data;
}

export async function updateTemplate(
  id: string,
  payload: Partial<{
    name: string;
    category?: string;
    subject: string;
    body: string;
    isActive?: boolean;
  }>
): Promise<EmailTemplateItem> {
  const { data } = await apiClient.patch<EmailTemplateItem>(`/email-templates/${id}`, payload);
  return data;
}

export async function duplicateTemplate(id: string): Promise<EmailTemplateItem> {
  const { data } = await apiClient.post<EmailTemplateItem>(`/email-templates/${id}/duplicate`);
  return data;
}

export async function deleteTemplate(id: string): Promise<void> {
  await apiClient.delete(`/email-templates/${id}`);
}

export async function seedStarterTemplates(): Promise<any> {
  const { data } = await apiClient.post('/email-templates/seed-starters');
  return data;
}
