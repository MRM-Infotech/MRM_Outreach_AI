import apiClient from './api';

export interface SavedView {
  id: string;
  organizationId: string;
  name: string;
  entityType: string;
  filters: Record<string, any>;
  visibleColumns?: string[];
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSavedViewInput {
  name: string;
  entityType?: string;
  filters: Record<string, any>;
  visibleColumns?: string[];
  isDefault?: boolean;
}

export async function getSavedViews(entityType: string = 'LEAD'): Promise<SavedView[]> {
  const { data } = await apiClient.get<SavedView[]>('/saved-views', {
    params: { entityType },
  });
  return data;
}

export async function createSavedView(input: CreateSavedViewInput): Promise<SavedView> {
  const { data } = await apiClient.post<SavedView>('/saved-views', input);
  return data;
}

export async function updateSavedView(id: string, input: Partial<CreateSavedViewInput>): Promise<SavedView> {
  const { data } = await apiClient.patch<SavedView>(`/saved-views/${id}`, input);
  return data;
}

export async function deleteSavedView(id: string): Promise<{ success: boolean }> {
  await apiClient.delete(`/saved-views/${id}`);
  return { success: true };
}
