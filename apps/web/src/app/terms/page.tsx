import React from 'react';
import { PUBLIC_BUSINESS_CONFIG } from '@/lib/env';
import { PublicLayout } from '@/components/layout/PublicLayout';

export const metadata = {
  title: 'Terms of Service | MRM Outreach AI',
  description: 'Terms governing lawful B2B agency usage of MRM Outreach AI.',
};

export default function TermsOfServicePage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl rounded-xl border border-[#E3E0F4] bg-white p-6 sm:p-10 space-y-6">
        <header className="space-y-2 border-b border-[#E3E0F4] pb-5">
          <h1 className="font-headline text-3xl font-bold tracking-tight text-[#1B1B24]">
            Terms of Service
          </h1>
          <p className="text-xs text-[#464555]">
            Operator: {PUBLIC_BUSINESS_CONFIG.name} • {PUBLIC_BUSINESS_CONFIG.address}
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
            1. Permitted B2B Use
          </h2>
          <p className="text-sm leading-relaxed text-[#464555]">
            MRM Outreach AI may only be used for lawful business-to-business lead research,
            spreadsheet enrichment, website auditing, and compliant outreach. Users are responsible
            for complying with applicable anti-spam and data protection laws in their operating
            jurisdictions.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
            2. Prohibited Conduct
          </h2>
          <p className="text-sm leading-relaxed text-[#464555]">
            Users must not send deceptive outreach, ignore recipient opt-outs, bypass suppression
            lists, upload unauthorized personal data, or attempt to circumvent workspace role
            permissions or sending rate limits.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
            3. Payments &amp; Refunds
          </h2>
          <p className="text-sm leading-relaxed text-[#464555]">
            Refund Policy: Not applicable. This web application does not process online card
            payments, checkout transactions, or paid self-serve subscriptions.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
            4. Contact
          </h2>
          <p className="text-sm leading-relaxed text-[#464555]">
            For legal inquiries, email{' '}
            <a href={`mailto:${PUBLIC_BUSINESS_CONFIG.email}`} className="text-[#3525CD] underline">
              {PUBLIC_BUSINESS_CONFIG.email}
            </a>{' '}
            or call{' '}
            <a
              href={`tel:${PUBLIC_BUSINESS_CONFIG.phone.replace(/[^\d+]/g, '')}`}
              className="text-[#3525CD] underline"
            >
              {PUBLIC_BUSINESS_CONFIG.phone}
            </a>
            .
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
