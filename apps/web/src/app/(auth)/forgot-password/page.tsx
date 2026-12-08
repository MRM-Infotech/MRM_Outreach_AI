'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { forgotPasswordFormSchema } from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/button';
import { NotAvailableState } from '@/components/ui/StatePanels';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notAvailable, setNotAvailable] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFieldError(undefined);
    setErrorMsg(null);
    setNotAvailable(false);

    const parsed = forgotPasswordFormSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: parsed.data,
      });

      if (res.status === 404) {
        setNotAvailable(true);
        return;
      }
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not process password reset request.');
        return;
      }
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md space-y-5">
      <div className="text-center">
        <h1 className="font-headline text-2xl font-semibold text-[#1B1B24]">
          Reset your password
        </h1>
        <p className="mt-1.5 text-sm text-[#464555]">
          Enter your work email and we will send a single-use reset link if an account exists.
        </p>
      </div>

      <div className="rounded-xl border border-[#E3E0F4] bg-white p-6 shadow-xs sm:p-7">
        {notAvailable && (
          <div className="mb-4">
            <NotAvailableState
              feature="Password reset request"
              endpoint="POST /api/auth/forgot-password"
              gapId="GAP-F2-01"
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

        {submitted ? (
          <div
            role="status"
            className="space-y-3 rounded-lg border border-[#15803D]/30 bg-[#DCFCE7] p-4 text-xs text-[#14532D]"
          >
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Check your inbox</span>
            </div>
            <p>
              If an account is registered for that email address, a single-use password reset link
              has been dispatched.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField id="forgot-email" label="Work email" error={fieldError} required>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(fieldError)}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
              />
            </FormField>

            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              loadingText="Sending reset link..."
              className="w-full"
            >
              Send reset link
            </Button>
          </form>
        )}

        <div className="mt-5 flex justify-between border-t border-[#E3E0F4] pt-4 text-xs">
          <Link href="/login" className="font-medium text-[#3525CD] hover:underline">
            Back to sign in
          </Link>
          <Link href="/reset-password" className="text-[#464555] hover:text-[#3525CD]">
            Have a reset token?
          </Link>
        </div>
      </div>
    </div>
  );
}
