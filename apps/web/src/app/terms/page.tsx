import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of Service and acceptable outreach compliance rules for MRM Outreach AI.",
};

export default function TermsPage() {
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
        <h1 className="text-3xl font-bold text-white">Terms of Service</h1>
        <p className="text-neutral-400">
          By accessing MRM Outreach AI, you agree to comply with applicable anti-spam, data
          protection, and acceptable-use requirements.
        </p>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">1. Authorized B2B Outreach</h2>
          <p className="text-neutral-300">
            Workspaces must only collect and contact publicly listed business entities in
            accordance with CAN-SPAM, GDPR, and local electronic messaging laws, and must honor
            all suppression and unsubscribe requests immediately.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">2. Security & Workspace Access</h2>
          <p className="text-neutral-300">
            You are responsible for safeguarding access to your workspace accounts and SMTP/SES
            credentials. Automated abuse, scraping of restricted internal networks, or attempts to
            bypass suppression lists are strictly prohibited.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">3. Data Ownership & Deletion</h2>
          <p className="text-neutral-300">
            Your organization retains ownership of all imported leads and campaign assets. You may
            export your leads or request complete workspace removal via{" "}
            <Link href="/settings#data-deletion" className="text-blue-400 underline">
              Settings → Data Deletion
            </Link>
            .
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
