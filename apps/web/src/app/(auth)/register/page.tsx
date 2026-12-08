'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { authSessionResponseSchema, registerFormSchema } from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/ToastProvider';

function RegisterFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshSession } = useAuth();
  const toast = useToast();

  const inviteToken = searchParams.get('invite') ?? '';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setFieldErrors({});

    const parsed = registerFormSchema.safeParse({ name, email, password, organizationName });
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
      const res = await apiRequest('/auth/register', {
        method: 'POST',
        body: {
          name: parsed.data.name,
          email: parsed.data.email,
          password: parsed.data.password,
          ...(parsed.data.organizationName ? { organizationName: parsed.data.organizationName } : {}),
          ...(inviteToken ? { inviteToken } : {}),
        },
        schema: authSessionResponseSchema,
      });

      if (!res.ok) {
        if (res.errorDetail?.fieldErrors) setFieldErrors(res.errorDetail.fieldErrors);
        setFormError(res.error ?? 'Could not create account.');
        return;
      }

      await refreshSession();
      toast.success(inviteToken ? 'Workspace invitation accepted.' : 'Workspace created.');
      router.push('/');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md space-y-5">
      <div className="text-center">
        <h1 className="font-headline text-2xl font-semibold tracking-tight text-[#1B1B24]">
          {inviteToken ? 'Accept workspace invitation' : 'Create your workspace'}
        </h1>
        <p className="mt-1.5 text-sm text-[#464555]">
          {inviteToken
            ? 'Set your profile details and password to join the invited workspace.'
            : 'Start managing leads, audits, and verified outreach in one workspace.'}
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
          <FormField id="reg-name" label="Full name" error={fieldErrors.name} required>
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              aria-invalid={Boolean(fieldErrors.name)}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Amina Rahman"
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
          </FormField>

          <FormField id="reg-email" label="Work email" error={fieldErrors.email} required>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(fieldErrors.email)}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
          </FormField>

          {!inviteToken && (
            <FormField
              id="reg-org"
              label="Workspace name"
              hint="Optional. Defaults to your name."
              error={fieldErrors.organizationName}
            >
              <input
                id="reg-org"
                type="text"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="MRM Infotech"
                className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
              />
            </FormField>
          )}

          <FormField
            id="reg-password"
            label="Password"
            hint="Use at least 8 characters."
            error={fieldErrors.password}
            required
          >
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(fieldErrors.password)}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
          </FormField>

          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            loadingText="Creating workspace..."
            className="w-full"
          >
            <span>{inviteToken ? 'Accept & join' : 'Create workspace'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>

        <div className="mt-5 border-t border-[#E3E0F4] pt-4 text-center text-xs text-[#464555]">
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-[#3525CD] hover:underline">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[#464555]">Loading registration form...</div>}>
      <RegisterFormInner />
    </Suspense>
  );
}
