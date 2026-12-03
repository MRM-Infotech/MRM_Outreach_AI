"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

const CONSENT_KEY = "mrm_cookie_consent";

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CONSENT_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }

    const handleReset = () => setVisible(true);
    window.addEventListener("mrm:open-cookie-settings", handleReset);
    return () => window.removeEventListener("mrm:open-cookie-settings", handleReset);
  }, []);

  const savePreference = (mode: "essential" | "all") => {
    try {
      window.localStorage.setItem(
        CONSENT_KEY,
        JSON.stringify({ mode, updatedAt: new Date().toISOString() }),
      );
    } catch {
      // Ignore storage errors in restricted browsing contexts
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      role="dialog"
      aria-label="Cookie consent"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-2xl rounded-xl border border-neutral-800 bg-neutral-950/95 p-4 text-xs text-neutral-200 shadow-2xl backdrop-blur"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
          <p className="leading-relaxed text-neutral-300">
            MRM Outreach AI uses strictly necessary HttpOnly session cookies for secure
            authentication and optional UI preference storage. Read our{" "}
            <Link href="/privacy" className="text-blue-400 underline hover:text-blue-300">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/terms" className="text-blue-400 underline hover:text-blue-300">
              Terms
            </Link>
            .
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => savePreference("essential")}
            className="h-8 border-neutral-700 bg-neutral-900 text-neutral-200 hover:bg-neutral-800"
          >
            Essential Only
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => savePreference("all")}
            className="h-8 bg-blue-600 text-white hover:bg-blue-500"
          >
            Accept All
          </Button>
        </div>
      </div>
    </aside>
  );
}
