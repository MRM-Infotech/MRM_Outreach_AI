import React from 'react';
import Link from 'next/link';
import { PUBLIC_BUSINESS_CONFIG } from '@/lib/env';
import { PublicLayout } from '@/components/layout/PublicLayout';

export const metadata = {
  title: 'Privacy Policy | MRM Outreach AI',
  description: 'How MRM Outreach AI collects, processes, secures, and deletes personal and B2B contact data.',
};

export default function PrivacyPolicyPage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl rounded-xl border border-[#E3E0F4] bg-white p-6 sm:p-10 space-y-6">
        <header className="space-y-2 border-b border-[#E3E0F4] pb-5">
          <h1 className="font-headline text-3xl font-bold tracking-tight text-[#1B1B24]">
            Privacy Policy
          </h1>
          <p className="text-xs text-[#464555]">
            Controller: {PUBLIC_BUSINESS_CONFIG.name} • {PUBLIC_BUSINESS_CONFIG.address}
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
            1. Information We Process
          </h2>
          <p className="text-sm leading-relaxed text-[#464555]">
            We process workspace account information (name, work email, hashed password, role) and
            publicly available B2B business contact details imported or discovered by agency users
            (business name, business address, public phone, public website URL, and business email
            address).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
            2. Authentication &amp; Cookies
          </h2>
          <p className="text-sm leading-relaxed text-[#464555]">
            Signed-in sessions use strictly necessary HttpOnly cookies. We never store authentication
            tokens in browser localStorage, sessionStorage, or URL query strings. See our{' '}
            <Link href="/cookies" className="font-medium text-[#3525CD] underline">
              Cookie Policy
            </Link>{' '}
            for details.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
            3. Opt-Outs, Suppression &amp; Data Deletion
          </h2>
          <p className="text-sm leading-relaxed text-[#464555]">
            Any business contact or workspace user may request opt-out suppression or deletion of
            their data at any time through our{' '}
            <Link href="/data-deletion" className="font-medium text-[#3525CD] underline">
              Data Deletion Request form
            </Link>{' '}
            or by emailing{' '}
            <a
              href={`mailto:${PUBLIC_BUSINESS_CONFIG.email}`}
              className="font-medium text-[#3525CD] underline"
            >
              {PUBLIC_BUSINESS_CONFIG.email}
            </a>
            . Suppression records retain only the minimal normalized email hash/address needed to
            prevent future contact.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
            4. Contact Details
          </h2>
          <p className="text-sm leading-relaxed text-[#464555]">
            {PUBLIC_BUSINESS_CONFIG.name}
            <br />
            {PUBLIC_BUSINESS_CONFIG.address}
            <br />
            Email:{' '}
            <a href={`mailto:${PUBLIC_BUSINESS_CONFIG.email}`} className="text-[#3525CD] underline">
              {PUBLIC_BUSINESS_CONFIG.email}
            </a>
            <br />
            Phone:{' '}
            <a
              href={`tel:${PUBLIC_BUSINESS_CONFIG.phone.replace(/[^\d+]/g, '')}`}
              className="text-[#3525CD] underline"
            >
              {PUBLIC_BUSINESS_CONFIG.phone}
            </a>
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
