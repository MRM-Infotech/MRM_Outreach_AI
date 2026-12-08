'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { resetPasswordFormSchema } from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/button';
import { NotAvailableState } from '@/components/ui/StatePanels';

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notAvailable, setNotAvailable] = useState(false);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFieldErrors({});
    setErrorMsg(null);
    setNotAvailable(false);

    const parsed = resetPasswordFormSchema.safeParse({ token, newPassword, confirmPassword });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: { token: parsed.data.token, newPassword: parsed.data.newPassword },
      });
      if (res.status === 404) {
        setNotAvailable(true);
        return;
      }
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Reset failed.');
        return;
      }
      setDone(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md space-y-5">
      <div className="text-center">
        <h1 className="font-headline text-2xl font-semibold text-[#1B1B24]">Set a new password</h1>
        <p className="mt-1.5 text-sm text-[#464555]">
          Reset tokens are single-use and invalidate prior sessions.
        </p>
      </div>

      <div className="rounded-xl border border-[#E3E0F4] bg-white p-6 shadow-xs sm:p-7">
        {notAvailable && (
          <div className="mb-4">
            <NotAvailableState
              feature="Password reset completion"
              endpoint="POST /api/auth/reset-password"
              gapId="GAP-F2-02"
            />
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-lg border border-[#BA1A1A]/30 bg-[#FFDAD6] px-3.5 py-2.5 text-xs text-[#93000A]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {done ? (
          <div
            role="status"
            className="space-y-3 rounded-lg border border-[#15803D]/30 bg-[#DCFCE7] p-4 text-xs text-[#14532D]"
          >
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Password updated</span>
            </div>
            <p>Your password has been changed. Sign in with your new password.</p>
            <Link href="/login" className="inline-block font-semibold text-[#3525CD] underline">
              Go to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField id="reset-token" label="Reset token" error={fieldErrors.token} required>
              <input
                id="reset-token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste token from reset email"
                className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 font-mono text-xs text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
              />
            </FormField>

            <FormField
              id="reset-new-pw"
              label="New password"
              hint="Minimum 8 characters."
              error={fieldErrors.newPassword}
              required
            >
              <input
                id="reset-new-pw"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
              />
            </FormField>

            <FormField
              id="reset-confirm-pw"
              label="Confirm new password"
              error={fieldErrors.confirmPassword}
              required
            >
              <input
                id="reset-confirm-pw"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
              />
            </FormField>

            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              loadingText="Updating password..."
              className="w-full"
            >
              Update password
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[#464555]">Loading reset form...</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}
