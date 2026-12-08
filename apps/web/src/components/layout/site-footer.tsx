import React from 'react';
import Link from 'next/link';
import { PUBLIC_BUSINESS_CONFIG } from '@/lib/env';

export function SiteFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-[#E3E0F4] bg-white px-4 py-4 text-xs text-[#464555] sm:px-6">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
        <p>
          &copy; {currentYear} {PUBLIC_BUSINESS_CONFIG.name}. All rights reserved.
        </p>
        <nav aria-label="Footer legal links" className="flex flex-wrap items-center gap-4">
          <Link href="/welcome" className="hover:text-[#3525CD]">
            Public Site
          </Link>
          <Link href="/privacy" className="hover:text-[#3525CD]">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-[#3525CD]">
            Terms of Service
          </Link>
          <Link href="/cookies" className="hover:text-[#3525CD]">
            Cookies
          </Link>
          <Link href="/data-deletion" className="hover:text-[#3525CD]">
            Data Deletion
          </Link>
        </nav>
      </div>
    </footer>
  );
}
