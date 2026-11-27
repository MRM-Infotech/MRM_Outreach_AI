export function extractDomainFromEmail(email: string): string | null {
  if (!email || !email.includes('@')) return null;
  return email.split('@')[1].trim().toLowerCase();
}

/**
 * Adapted from Twenty CRM blocklist pattern:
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

    // Domain wildcard check e.g. @domain.com or domain.com
    if (entry.startsWith('@')) {
      const bareDomain = entry.slice(1);
      return domain === bareDomain || (domain ? domain.endsWith(`.${bareDomain}`) : false);
    }

    return normalized === entry;
  });
}

/**
 * Clean responsive email HTML wrapper and variable substitution (adapted from twenty-emails)
 */
export function renderEmailTemplate(
  bodyTemplate: string,
  variables: Record<string, string | undefined | null>,
): { html: string; text: string } {
  let rendered = bodyTemplate;

  for (const [key, val] of Object.entries(variables)) {
    const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'gi');
    rendered = rendered.replace(regex, val || '');
  }

  const cleanText = rendered;

  // Format paragraphs nicely into responsive HTML
  const paragraphs = rendered
    .split(/\n\s*\n/)
    .map((p) => `<p style="margin: 0 0 16px; line-height: 1.6; color: #1f2937; font-size: 15px;">${p.replace(/\n/g, '<br />')}</p>`)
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

  return { html, text: cleanText };
}
