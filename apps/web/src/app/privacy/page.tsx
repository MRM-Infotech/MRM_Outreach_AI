import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How MRM Outreach AI handles workspace data, cookies, and data deletion requests.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-neutral-950 text-neutral-200">
      <header className="border-b border-neutral-800 px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>MRM Outreach AI</span>
          </Link>
          <Link href="/dashboard" className="text-xs text-blue-400 hover:underline">
            Back to Workspace
          </Link>
        </div>
      </header>

      <main className="mx-auto flex-1 max-w-4xl space-y-6 px-6 py-10 text-sm leading-relaxed">
        <h1 className="text-3xl font-bold text-white">Privacy Policy</h1>
        <p className="text-neutral-400">
          MRM InfoTech Ltd. (&quot;MRM Outreach AI&quot;) processes B2B workspace, lead, and
          email outreach records strictly on behalf of each authorized tenant organization.
        </p>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">1. Data We Collect</h2>
          <p className="text-neutral-300">
            We store account credentials (salted scrypt password hashes), workspace memberships,
            business contact records imported or collected by your team, website audit signals,
            and encrypted SMTP/SES delivery configuration.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">2. Cookies & Session Security</h2>
          <p className="text-neutral-300">
            Authentication uses strictly necessary HttpOnly session cookies so tokens are never
            readable by client-side scripts. Optional interface preferences (such as cookie
            banner dismissal) are stored locally in your browser.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">3. Email Compliance & Opt-Out</h2>
          <p className="text-neutral-300">
            Every outbound campaign message includes a unique one-click unsubscribe token and{" "}
            <code>List-Unsubscribe</code> header. Hard bounces and spam complaints reported by
            Amazon SES are automatically suppressed.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">4. Data Deletion Requests</h2>
          <p className="text-neutral-300">
            Workspace owners and users can initiate a workspace or account data deletion request
            at any time from{" "}
            <Link href="/settings#data-deletion" className="text-blue-400 underline">
              Settings → Data Deletion
            </Link>{" "}
            or by emailing{" "}
            <a href="mailto:support@mrminfotech.com" className="text-blue-400 underline">
              support@mrminfotech.com
            </a>
            .
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
