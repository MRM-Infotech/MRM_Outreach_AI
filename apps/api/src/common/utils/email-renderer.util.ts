export function extractDomainFromEmail(email: string): string | null {
  if (!email || !email.includes('@')) return null;
  return email.split('@')[1].trim().toLowerCase();
}

export function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Checks whether an email or domain is blocklisted.
 * Supports exact emails ("user@domain.com") and domain wildcards ("@domain.com").
 */
export function isEmailBlocklisted(
  email: string | null | undefined,
  suppressedList: { email: string; normalizedEmail: string }[],
): boolean {
  if (!email) return false;

  const normalized = email.trim().toLowerCase();
  const domain = extractDomainFromEmail(normalized);

  return suppressedList.some((item) => {
    const entry = item.normalizedEmail.trim().toLowerCase();

    if (entry.startsWith('@')) {
      const bareDomain = entry.slice(1);
      return domain === bareDomain || (domain ? domain.endsWith(`.${bareDomain}`) : false);
    }

    return normalized === entry;
  });
}

/**
 * Clean responsive email HTML wrapper and variable substitution with HTML escaping.
 */
export function renderEmailTemplate(
  bodyTemplate: string,
  variables: Record<string, string | undefined | null>,
): { html: string; text: string } {
  let renderedText = bodyTemplate;
  let renderedHtmlBody = escapeHtmlText(bodyTemplate);

  for (const [key, val] of Object.entries(variables)) {
    const safeKey = escapeRegExp(key);
    const regex = new RegExp(`{{\\s*${safeKey}\\s*}}`, 'gi');
    const rawVal = val || '';
    renderedText = renderedText.replace(regex, rawVal);
    renderedHtmlBody = renderedHtmlBody.replace(regex, escapeHtmlText(rawVal));
  }

  const paragraphs = renderedHtmlBody
    .split(/\n\s*\n/)
    .map(
      (p) =>
        `<p style="margin: 0 0 16px; line-height: 1.6; color: #1f2937; font-size: 15px;">${p.replace(/\n/g, '<br />')}</p>`,
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 24px;">
  <div style="max-width: 580px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 32px;">
    ${paragraphs}
  </div>
</body>
</html>`;

  return { html, text: renderedText };
}

export function appendUnsubscribeFooter(
  html: string,
  text: string,
  unsubscribeUrl: string,
): { html: string; text: string } {
  const safeUrl = escapeHtmlText(unsubscribeUrl);
  const footerHtml = `<div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #6b7280; text-align: center;">
  If you prefer not to receive future emails, you can <a href="${safeUrl}" style="color: #4b5563; text-decoration: underline;">unsubscribe here</a>.
</div>`;

  const updatedHtml = html.includes('</body>')
    ? html.replace('</body>', `${footerHtml}</body>`)
    : `${html}${footerHtml}`;

  const updatedText = `${text}\n\n---\nUnsubscribe: ${unsubscribeUrl}`;
  return { html: updatedHtml, text: updatedText };
}
