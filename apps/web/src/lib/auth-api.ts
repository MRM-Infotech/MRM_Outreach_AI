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
  accessToken: string;
  user: User;
  organization: Organization;
}

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>('/auth/login', { email, password });
  return data;
}

export async function registerUser(
  name: string,
  email: string,
  password: string,
  organizationName?: string
): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>('/auth/register', {
    name,
    email,
    password,
    organizationName,
  });
  return data;
}

export async function getMe(): Promise<any> {
  const { data } = await apiClient.get('/auth/me');
  return data;
}

export function saveAuthSession(session: AuthResponse): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('mrm_token', session.accessToken);
  localStorage.setItem('mrm_user', JSON.stringify(session.user));
  if (session.organization?.id) {
    localStorage.setItem('mrm_org_id', session.organization.id);
    localStorage.setItem('mrm_org', JSON.stringify(session.organization));
  }
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('mrm_token');
  localStorage.removeItem('mrm_user');
  localStorage.removeItem('mrm_org_id');
  localStorage.removeItem('mrm_org');
}

export function getStoredUser(): User | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('mrm_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
