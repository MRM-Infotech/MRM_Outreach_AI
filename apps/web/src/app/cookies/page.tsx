'use client';

import React, { useEffect, useState } from 'react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import {
  readCookieConsent,
  type CookieConsentChoice,
} from '@/components/layout/cookie-consent-banner';
import { Button } from '@/components/ui/button';

export default function CookiePolicyPage() {
  const [choice, setChoice] = useState<CookieConsentChoice | null>(null);

  useEffect(() => {
    const sync = () => setChoice(readCookieConsent());
    sync();
    window.addEventListener('mrm:cookie-consent-updated', sync);
    return () => window.removeEventListener('mrm:cookie-consent-updated', sync);
  }, []);

  const reopenBanner = () => {
    window.dispatchEvent(new Event('mrm:open-cookie-settings'));
  };

  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl rounded-xl border border-[#E3E0F4] bg-white p-6 sm:p-10 space-y-6">
        <header className="space-y-2 border-b border-[#E3E0F4] pb-5">
          <h1 className="font-headline text-3xl font-bold tracking-tight text-[#1B1B24]">
            Cookie Policy &amp; Preferences
          </h1>
          <p className="text-sm text-[#464555]">
            How cookies and browser storage are used on MRM Outreach AI, and how to update your
            consent at any time.
          </p>
        </header>

        <section className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-[#464555]">
            <p className="font-semibold text-[#1B1B24]">Current Preference</p>
            <p className="mt-0.5">
              {choice
                ? choice.analytics
                  ? 'Essential cookies + optional analytics enabled'
                  : 'Strictly essential cookies only (optional scripts disabled)'
                : 'No preference saved yet (optional scripts remain disabled by default)'}
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={reopenBanner}>
            Change Cookie Preferences
          </Button>
        </section>

        <section className="space-y-3">
          <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
            Cookies &amp; Storage Inventory
          </h2>
          <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
            <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
              <thead className="bg-[#F8F7FC] text-[#464555]">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Name</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Category</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0F4] bg-white text-[#464555]">
                <tr>
                  <td className="px-3.5 py-2.5 font-mono text-[#1B1B24]">access_token</td>
                  <td className="px-3.5 py-2.5">Strictly Necessary (HttpOnly)</td>
                  <td className="px-3.5 py-2.5">Authenticates signed-in workspace API requests safely.</td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2.5 font-mono text-[#1B1B24]">mrm_csrf_token</td>
                  <td className="px-3.5 py-2.5">Strictly Necessary</td>
                  <td className="px-3.5 py-2.5">Protects state-changing API requests against CSRF.</td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2.5 font-mono text-[#1B1B24]">mrm_cookie_consent</td>
                  <td className="px-3.5 py-2.5">Preference (localStorage)</td>
                  <td className="px-3.5 py-2.5">Remembers your cookie consent choice so optional scripts never load without opt-in.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </article>
    </PublicLayout>
  );
}
