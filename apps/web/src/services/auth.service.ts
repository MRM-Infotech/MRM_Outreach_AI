import { authSessionResponseSchema, sessionUserSchema } from '@/contracts';
import { apiGet, apiPost } from './api.service';

export const authService = {
  async primeCsrf() {
    return apiGet<{ csrfToken: string }>('/auth/csrf');
  },

  async login(email: string, password: string) {
    await this.primeCsrf().catch(() => undefined);
    return apiPost(
      '/auth/login',
      { email: email.trim().toLowerCase(), password },
      { schema: authSessionResponseSchema },
    );
  },

  async getSession() {
    return apiGet('/auth/me', sessionUserSchema);
  },

  async logout() {
    return apiPost('/auth/logout', {});
  },
};
