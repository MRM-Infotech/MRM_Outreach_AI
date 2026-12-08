'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const COOKIE_CONSENT_STORAGE_KEY = 'mrm_cookie_consent';

export interface CookieConsentChoice {
  essential: true;
  analytics: boolean;
  updatedAt: string;
}

export function readCookieConsent(): CookieConsentChoice | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentChoice>;
    return {
      essential: true,
      analytics: Boolean(parsed.analytics),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return null;
  }
}

/**
 * Optional third-party or analytics scripts MUST check this gate first.
 * Defaults to false so zero optional scripts load before explicit opt-in.
 */
export function hasAnalyticsConsent(): boolean {
  return readCookieConsent()?.analytics === true;
}

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const existing = readCookieConsent();
    if (!existing) {
      setVisible(true);
    }

    const handleOpen = () => setVisible(true);
    window.addEventListener('mrm:open-cookie-settings', handleOpen);
    return () => window.removeEventListener('mrm:open-cookie-settings', handleOpen);
  }, []);

  const savePreference = (analytics: boolean) => {
    const payload: CookieConsentChoice = {
      essential: true,
      analytics,
      updatedAt: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors in restricted privacy modes
    }
    window.dispatchEvent(new CustomEvent('mrm:cookie-consent-updated', { detail: payload }));
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed right-4 bottom-4 left-4 z-50 mx-auto max-w-2xl rounded-xl border border-[#E3E0F4] bg-white p-4 text-xs text-[#1B1B24] shadow-xl"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#3525CD]" aria-hidden="true" />
          <p className="leading-relaxed text-[#464555]">
            MRM Outreach AI uses strictly necessary HttpOnly cookies for sign-in security. Optional
            analytics scripts are disabled unless you opt in. Read our{' '}
            <Link href="/cookies" className="font-medium text-[#3525CD] underline">
              Cookie Policy
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="font-medium text-[#3525CD] underline">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => savePreference(false)}>
            Essential Only
          </Button>
          <Button variant="primary" size="sm" onClick={() => savePreference(true)}>
            Accept Optional
          </Button>
        </div>
      </div>
    </aside>
  );
}
