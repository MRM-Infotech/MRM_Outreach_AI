import apiClient from './api';

export interface ServiceOffering {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  category?: string;
  description: string;
  idealPainPoints?: string[];
  targetIndustries?: string[];
  keywords?: string[];
  startingPrice?: string;
  pitchAngle?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateServiceOfferingInput {
  name: string;
  slug?: string;
  category?: string;
  description: string;
  idealPainPoints?: string[];
  targetIndustries?: string[];
  keywords?: string[];
  startingPrice?: string;
  pitchAngle?: string;
  isActive?: boolean;
}

export async function getServiceOfferings(): Promise<ServiceOffering[]> {
  const { data } = await apiClient.get<ServiceOffering[]>('/service-offerings');
  return data;
}

export async function createServiceOffering(input: CreateServiceOfferingInput): Promise<ServiceOffering> {
  const { data } = await apiClient.post<ServiceOffering>('/service-offerings', input);
  return data;
}

export async function updateServiceOffering(
  id: string,
  input: Partial<CreateServiceOfferingInput>,
): Promise<ServiceOffering> {
  const { data } = await apiClient.patch<ServiceOffering>(`/service-offerings/${id}`, input);
  return data;
}

export async function deleteServiceOffering(id: string): Promise<{ success: boolean }> {
  await apiClient.delete(`/service-offerings/${id}`);
  return { success: true };
}

export async function seedDefaultServices(): Promise<{ message: string; services: ServiceOffering[] }> {
  const { data } = await apiClient.post<{ message: string; services: ServiceOffering[] }>(
    '/service-offerings/seed-defaults',
    {},
  );
  return data;
}
