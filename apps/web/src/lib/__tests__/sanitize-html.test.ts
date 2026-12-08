import { describe, expect, it } from 'vitest';
import { plainTextToSanitizedHtml, sanitizeEmailHtml } from '../sanitize-html';

describe('sanitizeEmailHtml (DOMPurify XSS safety)', () => {
  it('strips script tags, event handlers, iframes, and javascript: hrefs', () => {
    const dirty =
      '<p>Hello <strong>Owner</strong></p><script>alert(1)</script><img src=x onerror="alert(2)" /><a href="javascript:alert(3)">Click</a><iframe src="https://evil.example"></iframe>';
    const clean = sanitizeEmailHtml(dirty);

    expect(clean).toContain('<p>Hello <strong>Owner</strong></p>');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('<iframe');
  });

  it('escapes raw HTML in plain text drafts before converting to paragraphs', () => {
    const text = 'Hi there,\n\nWe saw <script>evil()</script> on your page.';
    const html = plainTextToSanitizedHtml(text);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;evil()&lt;/script&gt;');
  });
});
