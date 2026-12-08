import axios from 'axios';
import { API_BASE_URL } from './env';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== 'undefined' && error.response?.status === 401) {
      window.dispatchEvent(new CustomEvent('mrm:session-expired'));
    }
    return Promise.reject(error);
  },
);

export function getSafeApiErrorMessage(err: unknown, fallback: string): string {
  const anyErr = err as any;
  const raw = anyErr?.response?.data?.error?.message ?? anyErr?.response?.data?.message ?? anyErr?.response?.data?.error;
  if (typeof raw === 'string' && raw.trim() && raw.length < 200) {
    return raw;
  }
  if (Array.isArray(raw) && typeof raw[0] === 'string') {
    return raw[0];
  }
  return fallback;
}

export default apiClient;
