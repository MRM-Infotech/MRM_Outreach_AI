import * as dns from 'node:dns/promises';

const BLOCKED_EMAIL_PREFIXES = [
  'noreply',
  'no-reply',
  'donotreply',
  'do-not-reply',
  'mailer-daemon',
  'postmaster',
  'abuse',
  'privacy',
  'example',
  'test',
  'user',
  'sentry',
];

const BLOCKED_EXACT_LOCAL_DOMAINS = [
  'admin@wix.com',
  'support@wixpress.com',
];

const BLOCKED_DOMAINS = [
  'example.com',
  'domain.com',
  'wixpress.com',
  'sentry.io',
  'sentry.wixpress.com',
  'squarespace.com',
  'wordpress.com',
  'godaddy.com',
  'mailinator.com',
  'tempmail.com',
  'guerrillamail.com',
  '10minutemail.com',
];

const ASSET_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.css', '.js'];

const PLACEHOLDER_NAMES = new Set(['test', 'example', 'sample', 'untitled', 'n/a', 'na', 'none', 'null', 'unknown']);

export class LeadValidatorUtil {
  /**
   * Normalizes and strips trailing punctuation from candidate emails.
   */
  static cleanCandidateEmail(raw: string): string {
    return (raw || '')
      .trim()
      .replace(/^mailto:/i, '')
      .split('?')[0]
      .replace(/[,;.)>\]]+$/g, '')
      .trim()
      .toLowerCase();
  }

  /**
   * Validates email syntax and filters out image/asset false positives,
   * junk prefixes, and disposable/platform domains.
   */
  static isCleanEmailSyntax(email: string, options?: { strictB2B?: boolean }): boolean {
    if (!email) return false;
    const cleaned = this.cleanCandidateEmail(email);

    if (ASSET_EXTENSIONS.some((ext) => cleaned.endsWith(ext))) {
      return false;
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(cleaned)) return false;

    const [prefix, domain] = cleaned.split('@');
    if (!prefix || !domain) return false;

    if (BLOCKED_EXACT_LOCAL_DOMAINS.includes(cleaned)) {
      return false;
    }

    if (prefix.startsWith('admin@wix') || cleaned.includes('support@wixpress')) {
      return false;
    }

    if (BLOCKED_EMAIL_PREFIXES.some((bad) => prefix.includes(bad))) {
      return false;
    }

    if (BLOCKED_DOMAINS.some((blocked) => domain === blocked || domain.endsWith(`.${blocked}`))) {
      return false;
    }

    if (options?.strictB2B && domain === 'gmail.com') {
      return false;
    }

    return true;
  }

  /**
   * Verifies via DNS MX lookup that the email domain can receive emails.
   */
  static async hasValidMxRecord(email: string): Promise<boolean> {
    try {
      const domain = this.cleanCandidateEmail(email).split('@')[1];
      if (!domain) return false;

      const records = await dns.resolveMx(domain);
      return Array.isArray(records) && records.length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Full email validation: Syntax + Junk Filter + MX Check.
   */
  static async isValidLeadEmail(
    email: string,
    options?: { strictB2B?: boolean },
  ): Promise<boolean> {
    if (!this.isCleanEmailSyntax(email, options)) return false;
    return this.hasValidMxRecord(email);
  }

  /**
   * Rejects missing or placeholder/spam business names.
   */
  static isValidBusinessName(name?: string | null): boolean {
    const trimmed = (name ?? '').trim();
    if (trimmed.length < 2) return false;
    return !PLACEHOLDER_NAMES.has(trimmed.toLowerCase());
  }

  /**
   * Cleans and normalizes website URLs, stripping tracking parameters.
   */
  static normalizeWebsite(url?: string | null): string | null {
    const raw = (url ?? '').trim();
    if (!raw) return null;
    try {
      const formatted = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      const parsed = new URL(formatted);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
      const hostLower = parsed.hostname.toLowerCase();
      if (BLOCKED_DOMAINS.some((d) => hostLower === d || hostLower.endsWith(`.${d}`))) {
        return null;
      }
      return `${parsed.protocol}//${parsed.hostname}`;
    } catch {
      return null;
    }
  }
}
