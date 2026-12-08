export default function TermsOfServicePage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6 space-y-6 text-slate-700">
      <h1 className="text-3xl font-extrabold text-slate-900">Terms of Service</h1>
      <p className="text-sm text-slate-500">Effective Date: January 1, 2026 · MRM InfoTech</p>
      <section className="space-y-3 text-sm leading-relaxed">
        <p>
          By accessing MRM Outreach AI, you agree to use lead discovery, website auditing, and email outreach features solely for lawful B2B communication in compliance with applicable anti-spam regulations and opt-out requests.
        </p>
        <p>
          Workspaces are isolated per organization. You are responsible for safeguarding your third-party API keys and ensuring human review of outbound drafts prior to campaign dispatch.
        </p>
      </section>
    </article>
  );
}
