import DOMPurify from 'dompurify';

const ALLOWED_TAGS = ['p', 'br', 'strong', 'em', 'b', 'i', 'ul', 'ol', 'li', 'a', 'blockquote', 'span'];
const ALLOWED_ATTR = ['href', 'target', 'rel'];

/**
 * Sanitizes HTML snippets for safe email preview using DOMPurify with a strict tag/attribute allowlist.
 * Never pass untrusted HTML to dangerouslySetInnerHTML without passing through this function.
 */
export function sanitizeEmailHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  if (typeof window === 'undefined') {
    // Strip tags defensively during SSR
    return rawHtml.replace(/<[^>]*>/g, '');
  }

  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'svg'],
    FORBID_ATTR: ['style', 'onerror', 'onload', 'onclick', 'onmouseover'],
  });
}

/**
 * Converts plain text draft content into safe sanitized HTML paragraphs for optional HTML preview.
 */
export function plainTextToSanitizedHtml(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const html = escaped
    .split(/\n{2,}/)
    .map((para) => `<p>${para.replace(/\n/g, '<br />')}</p>`)
    .join('');
  return sanitizeEmailHtml(html);
}
