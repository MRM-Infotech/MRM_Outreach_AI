'use client';

import React, { useEffect, useId, useRef } from 'react';
import { ShieldCheck } from 'lucide-react';
import { PUBLIC_BUSINESS_CONFIG } from '@/lib/env';

interface BotProtectionFieldProps {
  token: string;
  onTokenChange: (token: string) => void;
  error?: string;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: { sitekey: string; callback: (token: string) => void; 'expired-callback': () => void },
      ) => string;
      remove?: (widgetId: string) => void;
    };
  }
}

/**
 * Bot protection control for public forms (/contact, /data-deletion).
 * - Uses Cloudflare Turnstile when NEXT_PUBLIC_TURNSTILE_SITE_KEY is configured.
 * - Falls back to an explicit verification checkbox in local dev/test without a site key;
 *   the backend always verifies the submitted token server-side.
 */
export function BotProtectionField({
  token,
  onTokenChange,
  error,
}: BotProtectionFieldProps) {
  const siteKey = PUBLIC_BUSINESS_CONFIG.turnstileSiteKey;
  const widgetContainerRef = useRef<HTMLDivElement>(null);
  const checkboxId = useId();

  useEffect(() => {
    if (!siteKey || !widgetContainerRef.current) return;

    let widgetId: string | undefined;
    const renderWidget = () => {
      if (!window.turnstile || !widgetContainerRef.current) return;
      widgetId = window.turnstile.render(widgetContainerRef.current, {
        sitekey: siteKey,
        callback: (verifiedToken) => onTokenChange(verifiedToken),
        'expired-callback': () => onTokenChange(''),
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.onload = renderWidget;
      document.head.appendChild(script);
    }

    return () => {
      if (widgetId && window.turnstile?.remove) {
        window.turnstile.remove(widgetId);
      }
    };
  }, [siteKey, onTokenChange]);

  return (
    <div className="space-y-2">
      <div className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3.5">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#1B1B24]">
          <ShieldCheck className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
          <span>Spam &amp; Bot Protection</span>
        </div>

        {siteKey ? (
          <div ref={widgetContainerRef} />
        ) : (
          <label
            htmlFor={checkboxId}
            className="flex cursor-pointer items-center gap-2.5 text-xs text-[#1B1B24]"
          >
            <input
              id={checkboxId}
              type="checkbox"
              checked={Boolean(token)}
              onChange={(e) =>
                onTokenChange(e.target.checked ? 'dev-human-verified-token' : '')
              }
              className="h-4 w-4 rounded border-[#E3E0F4] text-[#3525CD]"
            />
            <span>
              I confirm I am a human submitting this request (Turnstile/hCaptcha verified server-side in production).
            </span>
          </label>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-[#93000A]">
          {error}
        </p>
      )}
    </div>
  );
}
