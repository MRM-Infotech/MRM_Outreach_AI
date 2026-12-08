'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, MailCheck } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { NotAvailableState } from '@/components/ui/StatePanels';

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notAvailable, setNotAvailable] = useState(false);

  const handleConfirmVerify = async () => {
    if (!token) {
      setErrorMsg('Verification token is missing from the link.');
      return;
    }
    setVerifying(true);
    setErrorMsg(null);
    setNotAvailable(false);
    try {
      const res = await apiRequest('/auth/verify-email', {
        method: 'POST',
        body: { token },
      });
      if (res.status === 404) {
        setNotAvailable(true);
        return;
      }
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Verification link is invalid or expired.');
        return;
      }
      setVerified(true);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-xl border border-[#E3E0F4] bg-white p-6 text-center shadow-xs sm:p-7">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F2EFFF] text-[#3525CD]">
        <MailCheck className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1 className="font-headline mt-3 text-xl font-semibold text-[#1B1B24]">
        Verify your email address
      </h1>
      <p className="mt-1.5 text-sm text-[#464555]">
        Confirm below to activate your account. Requiring a click prevents email scanners from
        consuming your single-use token.
      </p>

      {notAvailable && (
        <div className="mt-4 text-left">
          <NotAvailableState
            feature="Email verification"
            endpoint="POST /api/auth/verify-email"
            gapId="GAP-F2-03"
          />
        </div>
      )}

      {errorMsg && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-[#BA1A1A]/30 bg-[#FFDAD6] px-3 py-2 text-xs text-[#93000A]"
        >
          {errorMsg}
        </p>
      )}

      {verified ? (
        <div
          role="status"
          className="mt-5 space-y-2 rounded-lg border border-[#15803D]/30 bg-[#DCFCE7] p-4 text-xs text-[#14532D]"
        >
          <p className="inline-flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Email verified successfully
          </p>
          <div>
            <Link href="/login" className="font-semibold text-[#3525CD] underline">
              Continue to sign in
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          <Button
            variant="primary"
            loading={verifying}
            loadingText="Verifying..."
            onClick={handleConfirmVerify}
            className="w-full"
          >
            Confirm email verification
          </Button>
          <Link href="/login" className="block text-xs font-medium text-[#3525CD] hover:underline">
            Return to sign in
          </Link>
        </div>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[#464555]">Loading verification...</div>}>
      <VerifyEmailInner />
    </Suspense>
  );
}
