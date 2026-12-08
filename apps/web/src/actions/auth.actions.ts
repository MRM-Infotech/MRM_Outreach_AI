import { authService } from '@/services/auth.service';

export interface ActionResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function signInAction(email: string, password: string): Promise<ActionResult> {
  if (!email.trim() || !password) {
    return { ok: false, error: 'Email and password are required.' };
  }

  const res = await authService.login(email, password);
  if (!res.ok) {
    return {
      ok: false,
      error: res.error ?? 'Unable to sign in. Verify the API server is running on port 3001.',
      fieldErrors: res.errorDetail?.fieldErrors,
    };
  }

  return { ok: true, data: res.data };
}

export async function signOutAction(): Promise<ActionResult> {
  const res = await authService.logout();
  return { ok: res.ok, error: res.error ?? undefined };
}
