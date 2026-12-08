export default function PrivacyPolicyPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6 space-y-6 text-slate-700">
      <h1 className="text-3xl font-extrabold text-slate-900">Privacy Policy</h1>
      <p className="text-sm text-slate-500">Effective Date: January 1, 2026 · MRM InfoTech</p>
      <section className="space-y-3 text-sm leading-relaxed">
        <p>
          MRM Outreach AI collects only workspace account credentials, user-provided API keys (stored with AES-256-GCM encryption), and B2B business records explicitly imported or discovered by authorized workspace members.
        </p>
        <p>
          Session authentication uses HttpOnly cookies and CSRF tokens. We never sell workspace data or expose encrypted integration secrets in client responses.
        </p>
        <p>
          To request account or workspace data export or deletion, contact{' '}
          <span className="font-medium text-slate-900">support@mrminfotech.com</span>.
        </p>
      </section>
    </article>
  );
}
