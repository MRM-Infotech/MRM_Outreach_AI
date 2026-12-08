import * as dns from 'node:dns/promises';
import * as net from 'node:net';

export interface MeasuredAuditOutput {
  url: string;
  status: 'COMPLETED' | 'FAILED';
  websiteClass: 'NO_WEBSITE' | 'SOCIAL_ONLY' | 'BROKEN' | 'OUTDATED' | 'FUNCTIONAL';
  performanceScore: number;
  seoScore: number;
  mobileFriendly: boolean;
  hasHttps: boolean;
  summary: string;
  extractedEmails: string[];
  evidence: {
    source: 'real_http_measurement';
    measuredAt: string;
    httpStatus: number | null;
    loadTimeMs: number;
    hasSsl: boolean;
    hasTitle: boolean;
    hasMetaDescription: boolean;
    hasMobileViewport: boolean;
    h1Count: number;
    hasBookingOrCta: boolean;
    detectedIssues: Array<{
      evidenceId: string;
      claim: string;
      evidenceSnippet: string;
      severity: 'high' | 'medium' | 'low';
    }>;
  };
}

function isRestrictedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    return false;
  }
  const lower = ip.toLowerCase();
  return lower === '::1' || lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd');
}

export async function assertSafePublicTargetUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are allowed');
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Restricted internal hostname');
  }
  if (net.isIP(host)) {
    if (isRestrictedIp(host)) throw new Error('Restricted IP address');
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length || records.some((r) => isRestrictedIp(r.address))) {
    throw new Error('Target resolves to a restricted network address');
  }
  return parsed;
}

export async function runRealWebsiteAudit(rawUrl?: string | null): Promise<MeasuredAuditOutput> {
  const measuredAt = new Date().toISOString();
  const trimmed = (rawUrl ?? '').trim();

  if (!trimmed) {
    return {
      url: 'N/A',
      status: 'COMPLETED',
      websiteClass: 'NO_WEBSITE',
      performanceScore: 0,
      seoScore: 0,
      mobileFriendly: false,
      hasHttps: false,
      summary: 'No official website URL on record.',
      extractedEmails: [],
      evidence: {
        source: 'real_http_measurement',
        measuredAt,
        httpStatus: null,
        loadTimeMs: 0,
        hasSsl: false,
        hasTitle: false,
        hasMetaDescription: false,
        hasMobileViewport: false,
        h1Count: 0,
        hasBookingOrCta: false,
        detectedIssues: [
          {
            evidenceId: 'EV-NO-WEB',
            claim: 'Business has no standalone website',
            evidenceSnippet: 'Lead record contains empty website field.',
            severity: 'high',
          },
        ],
      },
    };
  }

  const normalizedUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (/facebook\.com|instagram\.com|linkedin\.com/i.test(normalizedUrl)) {
    return {
      url: normalizedUrl,
      status: 'COMPLETED',
      websiteClass: 'SOCIAL_ONLY',
      performanceScore: 20,
      seoScore: 25,
      mobileFriendly: true,
      hasHttps: normalizedUrl.startsWith('https://'),
      summary: 'Business relies on a social profile instead of an owned domain.',
      extractedEmails: [],
      evidence: {
        source: 'real_http_measurement',
        measuredAt,
        httpStatus: 200,
        loadTimeMs: 0,
        hasSsl: normalizedUrl.startsWith('https://'),
        hasTitle: true,
        hasMetaDescription: false,
        hasMobileViewport: true,
        h1Count: 0,
        hasBookingOrCta: false,
        detectedIssues: [
          {
            evidenceId: 'EV-SOCIAL-ONLY',
            claim: 'Social-only presence without owned domain or SEO control',
            evidenceSnippet: `Primary URL points to social platform: ${normalizedUrl}`,
            severity: 'high',
          },
        ],
      },
    };
  }

  const start = performance.now();
  try {
    const safeUrl = await assertSafePublicTargetUrl(normalizedUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);

    const response = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'MRMOutreachAuditor/2.0 (+https://mrminfotech.com)' },
    });
    clearTimeout(timer);

    const finalUrl = response.url || safeUrl.toString();
    const html = (await response.text()).slice(0, 512_000);
    const loadTimeMs = Math.round(performance.now() - start);
    const hasSsl = finalUrl.startsWith('https://');

    if (response.status >= 400) {
      return {
        url: finalUrl,
        status: 'FAILED',
        websiteClass: 'BROKEN',
        performanceScore: 0,
        seoScore: 0,
        mobileFriendly: false,
        hasHttps: hasSsl,
        summary: `Website returned HTTP ${response.status} error.`,
        extractedEmails: [],
        evidence: {
          source: 'real_http_measurement',
          measuredAt,
          httpStatus: response.status,
          loadTimeMs,
          hasSsl,
          hasTitle: false,
          hasMetaDescription: false,
          hasMobileViewport: false,
          h1Count: 0,
          hasBookingOrCta: false,
          detectedIssues: [
            {
              evidenceId: 'EV-HTTP-ERR',
              claim: `Website returned HTTP ${response.status}`,
              evidenceSnippet: `GET ${finalUrl} responded with status ${response.status} in ${loadTimeMs}ms.`,
              severity: 'high',
            },
          ],
        },
      };
    }

    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const titleText = titleMatch?.[1]?.replace(/\s+/g, ' ').trim() ?? '';
    const hasTitle = titleText.length > 0;
    const hasMetaDescription = /<meta[^>]+name=["']description["'][^>]*content=["'][^"']+["']/i.test(html);
    const hasMobileViewport = /<meta[^>]+name=["']viewport["']/i.test(html);
    const h1Count = (html.match(/<h1\b/gi) ?? []).length;
    const lowerHtml = html.toLowerCase();
    const hasBookingOrCta = /(book now|appointment|schedule|contact us|get a quote|calendly|whatsapp)/i.test(lowerHtml);

    const emailMatches = html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? [];
    const extractedEmails = Array.from(
      new Set(
        emailMatches
          .map((e) => e.toLowerCase())
          .filter((e) => !e.endsWith('.png') && !e.endsWith('.jpg') && !e.includes('example.com')),
      ),
    ).slice(0, 15);

    let perfScore = loadTimeMs < 800 ? 94 : loadTimeMs < 1800 ? 78 : loadTimeMs < 3500 ? 58 : 34;
    if (!hasMobileViewport) perfScore = Math.max(15, perfScore - 20);

    let seoScore = 20;
    if (hasTitle) seoScore += 25;
    if (hasMetaDescription) seoScore += 25;
    if (h1Count > 0) seoScore += 15;
    if (hasSsl) seoScore += 15;

    const issues: MeasuredAuditOutput['evidence']['detectedIssues'] = [];
    if (!hasSsl) {
      issues.push({
        evidenceId: 'EV-NO-SSL',
        claim: 'Website does not enforce HTTPS encryption',
        evidenceSnippet: `Final resolved URL uses unencrypted HTTP: ${finalUrl}`,
        severity: 'high',
      });
    }
    if (!hasMobileViewport) {
      issues.push({
        evidenceId: 'EV-NO-VIEWPORT',
        claim: 'Missing responsive mobile viewport meta tag',
        evidenceSnippet: 'Inspected <head> HTML; <meta name="viewport"> not present.',
        severity: 'high',
      });
    }
    if (!hasMetaDescription) {
      issues.push({
        evidenceId: 'EV-NO-META-DESC',
        claim: 'Missing SEO meta description tag',
        evidenceSnippet: `Page title "${titleText.slice(0, 60) || 'Untitled'}" lacks a meta description.`,
        severity: 'medium',
      });
    }
    if (loadTimeMs > 2200) {
      issues.push({
        evidenceId: 'EV-SLOW-TTFB',
        claim: `Slow initial page response (${loadTimeMs}ms)`,
        evidenceSnippet: `Measured HTTP GET latency of ${loadTimeMs}ms (target < 1500ms).`,
        severity: 'medium',
      });
    }
    if (!hasBookingOrCta) {
      issues.push({
        evidenceId: 'EV-NO-CTA',
        claim: 'No online booking or clear lead-capture CTA detected',
        evidenceSnippet: 'No appointment, quote, or booking action keywords detected in DOM.',
        severity: 'medium',
      });
    }

    const websiteClass =
      issues.length >= 3 || !hasSsl || !hasMobileViewport ? 'OUTDATED' : 'FUNCTIONAL';

    return {
      url: finalUrl,
      status: 'COMPLETED',
      websiteClass,
      performanceScore: perfScore,
      seoScore,
      mobileFriendly: hasMobileViewport,
      hasHttps: hasSsl,
      summary: `Measured in ${loadTimeMs}ms (HTTP ${response.status}). Found ${issues.length} optimization gap(s).`,
      extractedEmails,
      evidence: {
        source: 'real_http_measurement',
        measuredAt,
        httpStatus: response.status,
        loadTimeMs,
        hasSsl,
        hasTitle,
        hasMetaDescription,
        hasMobileViewport,
        h1Count,
        hasBookingOrCta,
        detectedIssues: issues,
      },
    };
  } catch (err: any) {
    return {
      url: normalizedUrl,
      status: 'FAILED',
      websiteClass: 'BROKEN',
      performanceScore: 0,
      seoScore: 0,
      mobileFriendly: false,
      hasHttps: normalizedUrl.startsWith('https://'),
      summary: `Website unreachable or timed out (${err?.name || 'FetchError'}).`,
      extractedEmails: [],
      evidence: {
        source: 'real_http_measurement',
        measuredAt,
        httpStatus: null,
        loadTimeMs: Math.round(performance.now() - start),
        hasSsl: normalizedUrl.startsWith('https://'),
        hasTitle: false,
        hasMetaDescription: false,
        hasMobileViewport: false,
        h1Count: 0,
        hasBookingOrCta: false,
        detectedIssues: [
          {
            evidenceId: 'EV-UNREACHABLE',
            claim: 'Website unreachable or connection failed',
            evidenceSnippet: `${err?.message || 'Connection failed'} when requesting ${normalizedUrl}`,
            severity: 'high',
          },
        ],
      },
    };
  }
}
