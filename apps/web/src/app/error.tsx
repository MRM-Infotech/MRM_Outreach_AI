'use client';

import React from 'react';
import Link from 'next/link';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const safeMessage =
    process.env.NODE_ENV === 'production'
      ? 'An unexpected error interrupted this screen. Please try again or return to the homepage.'
      : error.message || 'An unexpected error interrupted this screen.';

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8F7FC] px-4 text-center text-[#1B1B24]">
      <div className="w-full max-w-md rounded-xl border border-[#E3E0F4] bg-white p-8 shadow-xs">
        <p className="font-mono text-xs font-semibold tracking-widest text-[#93000A] uppercase">
          Unexpected Error
        </p>
        <h1 className="font-headline mt-2 text-2xl font-semibold tracking-tight text-[#1B1B24]">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-[#464555]">{safeMessage}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-[#3525CD] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#4F46E5] focus-visible:outline-2 focus-visible:outline-[#3525CD]"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="rounded-lg border border-[#E3E0F4] bg-white px-4 py-2 text-sm font-medium text-[#1B1B24] transition hover:bg-[#F5F2FF] focus-visible:outline-2 focus-visible:outline-[#3525CD]"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
