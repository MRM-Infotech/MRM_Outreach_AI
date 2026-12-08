import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8F7FC] px-4 text-center text-[#1B1B24]">
      <div className="w-full max-w-md rounded-xl border border-[#E3E0F4] bg-white p-8 shadow-xs">
        <p className="font-mono text-xs font-semibold tracking-widest text-[#3525CD] uppercase">
          404 · Not Found
        </p>
        <h1 className="font-headline mt-2 text-2xl font-semibold tracking-tight text-[#1B1B24]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-[#464555]">
          The route you requested does not exist or has moved. Return to the workspace home to
          continue.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="rounded-lg bg-[#3525CD] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#4F46E5] focus-visible:outline-2 focus-visible:outline-[#3525CD]"
          >
            Go to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
