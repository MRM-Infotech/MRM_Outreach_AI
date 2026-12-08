'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';
import { authSessionResponseSchema, loginFormSchema } from '@/contracts';
import { apiRequest, validateSafeRedirect } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/ToastProvider';

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshSession } = useAuth();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const safeNext = validateSafeRedirect(searchParams.get('next'));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setFieldErrors({});

    const parsed = loginFormSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrs[key]) nextErrs[key] = issue.message;
      }
      setFieldErrors(nextErrs);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: parsed.data,
        schema: authSessionResponseSchema,
      });

      if (!res.ok) {
        if (res.errorDetail?.fieldErrors && Object.keys(res.errorDetail.fieldErrors).length > 0) {
          setFieldErrors(res.errorDetail.fieldErrors);
        }
        setFormError(res.error ?? 'Unable to sign in right now.');
        return;
      }

      await refreshSession();
      toast.success('Signed in to your workspace.');
      router.push(safeNext);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md space-y-5">
      <div className="text-center">
        <h1 className="font-headline text-2xl font-semibold tracking-tight text-[#1B1B24]">
          Sign in to your workspace
        </h1>
        <p className="mt-1.5 text-sm text-[#464555]">
          Access lead discovery, email verification, audits, and human-reviewed outreach.
        </p>
      </div>

      <div className="rounded-xl border border-[#E3E0F4] bg-white p-6 shadow-xs sm:p-7">
        {formError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-lg border border-[#BA1A1A]/30 bg-[#FFDAD6] px-3.5 py-2.5 text-xs text-[#93000A]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField
            id="login-email"
            label="Work email"
            error={fieldErrors.email}
            required
          >
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 text-sm text-[#1B1B24] placeholder:text-[#464555]/70 focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
          </FormField>

          <FormField
            id="login-password"
            label="Password"
            error={fieldErrors.password}
            required
          >
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 text-sm text-[#1B1B24] placeholder:text-[#464555]/70 focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
          </FormField>

          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-[#3525CD] hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            loadingText="Signing in..."
            className="w-full"
          >
            <span>Sign in</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E0F4] pt-4 text-xs text-[#464555]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
            HttpOnly cookie session
          </span>
          <Link href="/register" className="font-medium text-[#3525CD] hover:underline">
            Create workspace
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[#464555]">Loading sign-in form...</div>}>
      <LoginFormInner />
    </Suspense>
  );
}
