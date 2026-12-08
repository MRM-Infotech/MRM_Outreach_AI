'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Layers, Mail, Menu, Phone, X } from 'lucide-react';
import { PUBLIC_BUSINESS_CONFIG } from '@/lib/env';
import { CookieConsentBanner } from './cookie-consent-banner';

const PUBLIC_NAV = [
  { label: 'How It Works', href: '/how-it-works' },
  { label: 'Features', href: '/features' },
  { label: 'Compliance', href: '/compliance' },
  { label: 'Contact', href: '/contact' },
];

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const openCookiePreferences = () => {
    window.dispatchEvent(new Event('mrm:open-cookie-settings'));
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F7FC] text-[#1B1B24]">
      <a href="#public-main" className="skip-link">
        Skip to main content
      </a>

      {/* Public Header */}
      <header className="sticky top-0 z-30 border-b border-[#E3E0F4] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/welcome"
            className="inline-flex items-center gap-2.5 font-headline text-base font-bold tracking-tight text-[#1B1B24]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3525CD] text-white">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>MRM Outreach AI</span>
          </Link>

          <nav aria-label="Public navigation" className="hidden items-center gap-6 md:flex">
            {PUBLIC_NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-sm font-medium transition-colors ${
                    active ? 'text-[#3525CD]' : 'text-[#464555] hover:text-[#1B1B24]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <Link
              href="/login"
              className="inline-flex min-h-[38px] items-center rounded-lg border border-[#E3E0F4] bg-white px-3.5 py-1.5 text-xs font-medium text-[#1B1B24] hover:bg-[#F5F2FF]"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex min-h-[38px] items-center rounded-lg bg-[#3525CD] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#2B1EB0]"
            >
              Create Workspace
            </Link>
          </div>

          <button
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="public-mobile-menu"
            onClick={() => setMenuOpen((v) => !v)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#E3E0F4] bg-white text-[#1B1B24] md:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {menuOpen && (
          <nav
            id="public-mobile-menu"
            aria-label="Mobile public navigation"
            className="border-t border-[#E3E0F4] bg-white px-4 py-4 space-y-2 md:hidden"
          >
            {PUBLIC_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="block rounded-lg px-3 py-2.5 text-sm font-medium text-[#1B1B24] hover:bg-[#F5F2FF]"
              >
                {item.label}
              </Link>
            ))}
            <div className="flex flex-col gap-2 border-t border-[#E3E0F4] pt-3">
              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#E3E0F4] bg-white px-4 py-2 text-sm font-medium text-[#1B1B24]"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                onClick={() => setMenuOpen(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#3525CD] px-4 py-2 text-sm font-medium text-white"
              >
                Create Workspace
              </Link>
            </div>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main id="public-main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {children}
      </main>

      {/* Public Footer */}
      <footer className="border-t border-[#E3E0F4] bg-white text-xs text-[#464555]">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
          <div className="space-y-2">
            <p className="font-headline text-sm font-bold text-[#1B1B24]">
              {PUBLIC_BUSINESS_CONFIG.name}
            </p>
            <p className="leading-relaxed">{PUBLIC_BUSINESS_CONFIG.address}</p>
            <div className="flex flex-col gap-1 pt-1">
              <a
                href={`mailto:${PUBLIC_BUSINESS_CONFIG.email}`}
                className="inline-flex items-center gap-1.5 text-[#3525CD] hover:underline"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {PUBLIC_BUSINESS_CONFIG.email}
              </a>
              <a
                href={`tel:${PUBLIC_BUSINESS_CONFIG.phone.replace(/[^\d+]/g, '')}`}
                className="inline-flex items-center gap-1.5 text-[#1B1B24] hover:text-[#3525CD] hover:underline"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                {PUBLIC_BUSINESS_CONFIG.phone}
              </a>
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-[#1B1B24]">Platform</p>
            <ul className="space-y-1.5">
              <li>
                <Link href="/welcome" className="hover:text-[#3525CD]">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:text-[#3525CD]">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/features" className="hover:text-[#3525CD]">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/compliance" className="hover:text-[#3525CD]">
                  Responsible Use &amp; Compliance
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-[#1B1B24]">Legal &amp; Privacy</p>
            <ul className="space-y-1.5">
              <li>
                <Link href="/privacy" className="hover:text-[#3525CD]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#3525CD]">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/cookies" className="hover:text-[#3525CD]">
                  Cookie Policy
                </Link>
              </li>
              <li>
                <Link href="/data-deletion" className="hover:text-[#3525CD]">
                  Data Deletion Request
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#3525CD]">
                  Contact Us
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={openCookiePreferences}
                  className="text-left text-[#3525CD] hover:underline"
                >
                  Cookie Preferences
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#E3E0F4] px-4 py-4 sm:px-6">
          <div className="mx-auto flex w-full max-w-6xl flex-col justify-between gap-2 text-[11px] sm:flex-row">
            <p>
              &copy; {currentYear} {PUBLIC_BUSINESS_CONFIG.name}. All rights reserved.
            </p>
            <p>
              Refund Policy: Not applicable — no online payments or subscriptions are processed on this site.
            </p>
          </div>
        </div>
      </footer>

      <CookieConsentBanner />
    </div>
  );
}
