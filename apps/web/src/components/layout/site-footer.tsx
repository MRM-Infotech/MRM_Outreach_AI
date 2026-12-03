"use client";

import React from "react";
import Link from "next/link";

export function SiteFooter() {
  const year = new Date().getFullYear();

  const openCookiePreferences = () => {
    window.dispatchEvent(new CustomEvent("mrm:open-cookie-settings"));
  };

  return (
    <footer className="border-t border-border/60 bg-background/80 px-4 py-4 text-xs text-muted-foreground sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 sm:flex-row">
        <p>© {year} MRM InfoTech Ltd. All rights reserved.</p>
        <nav aria-label="Legal and privacy links" className="flex flex-wrap items-center gap-4">
          <Link href="/privacy" className="hover:text-foreground transition-colors">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-foreground transition-colors">
            Terms of Service
          </Link>
          <Link href="/settings#data-deletion" className="hover:text-foreground transition-colors">
            Data Deletion
          </Link>
          <button
            type="button"
            onClick={openCookiePreferences}
            className="hover:text-foreground transition-colors cursor-pointer"
          >
            Cookie Settings
          </button>
        </nav>
      </div>
    </footer>
  );
}
