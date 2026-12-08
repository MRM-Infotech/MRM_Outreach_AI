import React from 'react';
import Link from 'next/link';
import { Layers } from 'lucide-react';
import { SiteFooter } from '@/components/layout/site-footer';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[#F8F7FC] text-[#1B1B24]">
      <header className="border-b border-[#E3E0F4] bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
          <Link
            href="/"
            aria-label="MRM Outreach AI Home"
            className="inline-flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-[#3525CD]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3525CD] text-white">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-headline text-sm font-semibold text-[#1B1B24]">
              MRM Outreach AI
            </span>
          </Link>
          <Link
            href="/welcome"
            className="text-xs font-medium text-[#3525CD] hover:underline"
          >
            About the platform
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">{children}</main>
      <SiteFooter />
    </div>
  );
}
