'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export default function RegisterDisabledPage() {
  return (
    <div className="w-full max-w-md space-y-5">
      <div className="rounded-xl border border-[#E3E0F4] bg-white p-7 text-center shadow-xs">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5F2FF] text-[#3525CD]">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="font-headline text-xl font-semibold text-[#1B1B24]">
          Registration Disabled
        </h1>
        <p className="mt-2 text-sm text-[#464555]">
          Public registration is temporarily disabled. Please sign in with your workspace account.
        </p>
        <Link
          href="/login"
          className="mt-5 inline-flex w-full items-center justify-center rounded-lg bg-[#3525CD] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2B1EB0]"
        >
          Go to Sign In
        </Link>
      </div>
    </div>
  );
}
