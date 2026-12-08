import apiClient from './api';

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
}

export interface AuthResponse {
  user: User;
  organization: Organization;
}

export interface AuthProfile extends User {
  organization: Organization | null;
  memberships: Array<{
    id: string;
    role: string;
    organizationId: string;
    organizationName: string;
  }>;
}

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>('/auth/login', { email, password });
  return data;
}

export async function registerUser(
  name: string,
  email: string,
  password: string,
  organizationName?: string,
): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>('/auth/register', {
    name,
    email,
    password,
    organizationName,
  });
  return data;
}

export async function logoutUser(): Promise<void> {
  try {
    await apiClient.post('/auth/logout');
  } finally {
    clearAuthSession();
  }
}

export async function getMe(): Promise<AuthProfile> {
  const { data } = await apiClient.get<AuthProfile>('/auth/me');
  return data;
}

/**
 * Auth sessions rely strictly on HttpOnly cookies; never persist tokens or user profiles in storage.
 */
export function getStoredUser(): User | null {
  return null;
}

export function getStoredOrg(): Organization | null {
  return null;
}

export function saveAuthSession(_session?: unknown): void {
  clearAuthSession();
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('mrm_token');
  localStorage.removeItem('mrm_user');
  localStorage.removeItem('mrm_org_id');
  localStorage.removeItem('mrm_org');
}
