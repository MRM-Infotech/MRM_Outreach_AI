'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, MailX } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { PublicLayout } from '@/components/layout/PublicLayout';

const unsubscribeResponseSchema = z.object({
  unsubscribed: z.boolean().optional().default(true),
  email: z.string().nullable().optional().default(null),
});

function UnsubscribeContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Security & scanner safety: NEVER auto-unsubscribe on page load / GET.
  // Requires explicit user click to send POST /api/public/unsubscribe.
  const handleConfirmUnsubscribe = async () => {
    if (!token || submitting || completed) return;
    setSubmitting(true);
    setError(null);

    const res = await apiRequest('/public/unsubscribe', {
      method: 'POST',
      body: { token },
      schema: unsubscribeResponseSchema,
      _skipRefresh: true,
    });
    setSubmitting(false);

    if (res.ok) {
      setCompleted(true);
      setMaskedEmail(res.data?.email ?? null);
    } else {
      setError(res.error ?? 'That unsubscribe link is invalid or has expired.');
    }
  };

  return (
    <div className="mx-auto max-w-lg rounded-xl border border-[#E3E0F4] bg-white p-6 sm:p-8 space-y-5">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F2EFFF] text-[#3525CD]">
          <MailX className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h1 className="font-headline text-xl font-bold text-[#1B1B24]">
            Unsubscribe from Outreach Emails
          </h1>
          <p className="text-xs text-[#464555]">
            Confirm below to add your address to the permanent suppression list.
          </p>
        </div>
      </div>

      {!token ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[#BA1A1A]/30 bg-[#FFDAD6] p-4 text-xs text-[#93000A]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Missing unsubscribe token</p>
            <p className="mt-1">
              Open the personalized unsubscribe link directly from your email, or submit a removal request on our{' '}
              <Link href="/data-deletion" className="underline font-medium">
                Data Deletion page
              </Link>
              .
            </p>
          </div>
        </div>
      ) : completed ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-[#15803D]/30 bg-[#DCFCE7] p-4 text-xs text-[#14532D]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">You have been unsubscribed</p>
            <p>
              {maskedEmail
                ? `Address ${maskedEmail} has been added to our workspace suppression list and will not receive future outreach.`
                : 'Your email address has been permanently added to our suppression list.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[#464555]">
            To prevent automated email link scanners from triggering accidental opt-outs, please click the button below to confirm that you want to stop receiving outreach emails.
          </p>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#BA1A1A]/30 bg-[#FFDAD6] p-3 text-xs text-[#93000A]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <Button
            variant="primary"
            className="w-full"
            loading={submitting}
            loadingText="Processing opt-out..."
            onClick={handleConfirmUnsubscribe}
          >
            Confirm Unsubscribe
          </Button>
        </div>
      )}
    </div>
  );
}

export function UnsubscribeClient() {
  return (
    <PublicLayout>
      <Suspense fallback={<div className="mx-auto max-w-lg rounded-xl border border-[#E3E0F4] bg-white p-8 text-sm text-[#464555]">Loading unsubscribe options...</div>}>
        <UnsubscribeContent />
      </Suspense>
    </PublicLayout>
  );
}
