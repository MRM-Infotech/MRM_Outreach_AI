import { Injectable } from '@nestjs/common';
import { LeadStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { assertSafePublicTargetUrl } from '../../website-audit/real-auditor.util';
import {
  normalizeBusinessName,
  normalizeDomain,
  normalizeEmail,
} from '../utils/csv-parser.util';

export interface DeepCrawlResult {
  url: string;
  title: string | null;
  emails: string[];
  phones: string[];
  socials: {
    whatsapp?: string;
    facebook?: string;
    instagram?: string;
    linkedin?: string;
    youtube?: string;
  };
  techStack: string[];
  hasBookingCta: boolean;
  hasPixel: boolean;
  hasAnalytics: boolean;
  pagesCrawled: string[];
  completenessScore: number;
}

const CONTACT_PATH_CANDIDATES = ['/contact', '/contact-us', '/about', '/about-us', '/team'];
const IGNORED_EMAIL_EXT = /\.(png|jpg|jpeg|gif|webp|svg|css|js|woff|woff2|ico)$/i;
const IGNORED_EMAIL_DOMAINS = [
  'example.com',
  'sentry.io',
  'wixpress.com',
  'schema.org',
  'w3.org',
  'googleapis.com',
];

@Injectable()
export class DeepCrawlerService {
  constructor(private readonly prisma: PrismaService) {}

  private async fetchHtmlSafe(
    rawUrl: string,
    timeoutMs = 6000,
  ): Promise<{ finalUrl: string; html: string } | null> {
    try {
      const safeUrl = await assertSafePublicTargetUrl(rawUrl);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(safeUrl.toString(), {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; MRMOutreachCrawler/2.0; +https://mrminfotech.com)',
          Accept: 'text/html,application/xhtml+xml',
        },
      });
      clearTimeout(timer);
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        return null;
      }
      const html = (await res.text()).slice(0, 350_000);
      return { finalUrl: res.url || safeUrl.toString(), html };
    } catch {
      return null;
    }
  }

  private extractFromHtml(html: string) {
    const emailSet = new Set<string>();
    const phoneSet = new Set<string>();

    for (const m of html.matchAll(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi)) {
      const clean = normalizeEmail(m[1]);
      if (clean) emailSet.add(clean);
    }

    const rawEmails = html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? [];
    for (const raw of rawEmails) {
      const clean = normalizeEmail(raw);
      if (!clean) continue;
      if (IGNORED_EMAIL_EXT.test(clean)) continue;
      if (IGNORED_EMAIL_DOMAINS.some((d) => clean.endsWith(`@${d}`))) continue;
      emailSet.add(clean);
    }

    for (const m of html.matchAll(/tel:([+\d\s\-().]{7,22})/gi)) {
      const digits = m[1].replace(/[^\d+]/g, '');
      if (digits.length >= 8 && digits.length <= 16) phoneSet.add(m[1].trim());
    }
    const textPhones =
      html.match(/(?:\+|00)[1-9]\d{0,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,5}/g) ?? [];
    for (const p of textPhones.slice(0, 8)) {
      const digits = p.replace(/[^\d+]/g, '');
      if (digits.length >= 9 && digits.length <= 16) phoneSet.add(p.trim());
    }

    const socials: DeepCrawlResult['socials'] = {};
    const waMatch = html.match(/https?:\/\/(?:wa\.me|api\.whatsapp\.com)\/[^\s"'<>)]+/i);
    if (waMatch) socials.whatsapp = waMatch[0];

    const fbMatch = html.match(
      /https?:\/\/(?:www\.)?facebook\.com\/(?!sharer|share\.php|tr\?)[a-zA-Z0-9._\-/]+/i,
    );
    if (fbMatch) socials.facebook = fbMatch[0];

    const igMatch = html.match(/https?:\/\/(?:www\.)?instagram\.com\/[a-zA-Z0-9._\-]+/i);
    if (igMatch) socials.instagram = igMatch[0];

    const liMatch = html.match(
      /https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9._\-]+/i,
    );
    if (liMatch) socials.linkedin = liMatch[0];

    const ytMatch = html.match(
      /https?:\/\/(?:www\.)?youtube\.com\/(?:@|channel\/|c\/)[a-zA-Z0-9._\-]+/i,
    );
    if (ytMatch) socials.youtube = ytMatch[0];

    const lower = html.toLowerCase();
    const techSet = new Set<string>();
    if (lower.includes('wp-content') || lower.includes('wp-includes')) techSet.add('WordPress');
    if (lower.includes('woocommerce')) techSet.add('WooCommerce');
    if (lower.includes('cdn.shopify.com') || lower.includes('shopify.theme')) techSet.add('Shopify');
    if (lower.includes('wix.com') || lower.includes('wixstatic.com')) techSet.add('Wix');
    if (lower.includes('squarespace.com')) techSet.add('Squarespace');
    if (lower.includes('webflow.com') || lower.includes('w-webflow')) techSet.add('Webflow');
    if (lower.includes('/_next/static')) techSet.add('Next.js');
    if (lower.includes('elementor')) techSet.add('Elementor');

    const hasPixel = lower.includes('fbevents.js') || lower.includes('fbq(');
    const hasAnalytics =
      lower.includes('googletagmanager.com') ||
      lower.includes('google-analytics.com') ||
      lower.includes('gtag(');
    const hasBookingCta =
      /(book now|book an appointment|schedule a call|calendly|acuityscheduling|opentable|reserve a table|get a quote)/i.test(
        lower,
      );

    if (hasPixel) techSet.add('Meta Pixel');
    if (hasAnalytics) techSet.add('Google Analytics');

    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch?.[1]?.replace(/\s+/g, ' ').trim().slice(0, 140) || null;

    return {
      title,
      emails: Array.from(emailSet),
      phones: Array.from(phoneSet),
      socials,
      techStack: Array.from(techSet),
      hasPixel,
      hasAnalytics,
      hasBookingCta,
    };
  }

  computeCompletenessScore(data: {
    email?: string | null;
    phone?: string | null;
    website?: string | null;
    socials?: Record<string, unknown> | null;
    location?: string | null;
    techStack?: string[];
  }): number {
    let score = 15;
    if (data.email) score += 30;
    if (data.phone) score += 20;
    if (data.website) score += 15;
    if (data.location) score += 5;
    const socialCount = data.socials ? Object.values(data.socials).filter(Boolean).length : 0;
    if (socialCount > 0) score += Math.min(10, socialCount * 5);
    if (data.techStack && data.techStack.length > 0) score += 5;
    return Math.min(100, score);
  }

  async crawlWebsite(rawUrl: string): Promise<DeepCrawlResult> {
    const normalized = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;

    const home = await this.fetchHtmlSafe(normalized, 6500);
    if (!home) {
      return {
        url: normalized,
        title: null,
        emails: [],
        phones: [],
        socials: {},
        techStack: [],
        hasBookingCta: false,
        hasPixel: false,
        hasAnalytics: false,
        pagesCrawled: [],
        completenessScore: 20,
      };
    }

    const baseOrigin = new URL(home.finalUrl).origin;
    const homeData = this.extractFromHtml(home.html);
    const pagesCrawled = [home.finalUrl];

    const linkCandidates = new Set<string>();
    for (const m of home.html.matchAll(/href=["']([^"'#]+)["']/gi)) {
      const href = m[1].trim();
      if (/(contact|about|team|reach|connect)/i.test(href)) {
        try {
          const resolved = new URL(href, baseOrigin);
          if (resolved.origin === baseOrigin && resolved.pathname !== '/') {
            linkCandidates.add(resolved.toString());
          }
        } catch {
          // ignore malformed href
        }
      }
      if (linkCandidates.size >= 3) break;
    }

    if (linkCandidates.size === 0) {
      for (const p of CONTACT_PATH_CANDIDATES.slice(0, 2)) {
        linkCandidates.add(`${baseOrigin}${p}`);
      }
    }

    const subPages = await Promise.all(
      Array.from(linkCandidates)
        .slice(0, 3)
        .map((u) => this.fetchHtmlSafe(u, 4500)),
    );

    const allEmails = new Set(homeData.emails);
    const allPhones = new Set(homeData.phones);
    const mergedSocials = { ...homeData.socials };
    const mergedTech = new Set(homeData.techStack);
    let hasPixel = homeData.hasPixel;
    let hasAnalytics = homeData.hasAnalytics;
    let hasBookingCta = homeData.hasBookingCta;

    for (const sub of subPages) {
      if (!sub) continue;
      pagesCrawled.push(sub.finalUrl);
      const ext = this.extractFromHtml(sub.html);
      ext.emails.forEach((e) => allEmails.add(e));
      ext.phones.forEach((p) => allPhones.add(p));
      if (!mergedSocials.whatsapp && ext.socials.whatsapp) mergedSocials.whatsapp = ext.socials.whatsapp;
      if (!mergedSocials.facebook && ext.socials.facebook) mergedSocials.facebook = ext.socials.facebook;
      if (!mergedSocials.instagram && ext.socials.instagram) mergedSocials.instagram = ext.socials.instagram;
      if (!mergedSocials.linkedin && ext.socials.linkedin) mergedSocials.linkedin = ext.socials.linkedin;
      if (!mergedSocials.youtube && ext.socials.youtube) mergedSocials.youtube = ext.socials.youtube;
      ext.techStack.forEach((t) => mergedTech.add(t));
      hasPixel = hasPixel || ext.hasPixel;
      hasAnalytics = hasAnalytics || ext.hasAnalytics;
      hasBookingCta = hasBookingCta || ext.hasBookingCta;
    }

    const emails = Array.from(allEmails).slice(0, 8);
    const phones = Array.from(allPhones).slice(0, 6);
    const techStack = Array.from(mergedTech);

    return {
      url: home.finalUrl,
      title: homeData.title,
      emails,
      phones,
      socials: mergedSocials,
      techStack,
      hasBookingCta,
      hasPixel,
      hasAnalytics,
      pagesCrawled,
      completenessScore: this.computeCompletenessScore({
        email: emails[0],
        phone: phones[0],
        website: home.finalUrl,
        socials: mergedSocials,
        techStack,
      }),
    };
  }

  async enrichLeadsBatch(
    organizationId: string,
    userId: string,
    input: {
      leadIds?: string[];
      urls?: string[];
      niche?: string;
      location?: string;
      batchTag?: string;
    },
  ) {
    const results: Array<{
      leadId: string;
      businessName: string;
      emailFound: string | null;
      phoneFound: string | null;
      whatsappFound: string | null;
      techStack: string[];
    }> = [];

    if (input.leadIds && input.leadIds.length > 0) {
      const leads = await this.prisma.withWorkspace(organizationId, (tx) =>
        tx.lead.findMany({
          where: {
            organizationId,
            id: { in: input.leadIds!.slice(0, 10) },
            deletedAt: null,
          },
        }),
      );

      for (const lead of leads) {
        if (!lead.website) continue;
        const crawled = await this.crawlWebsite(lead.website);
        const existingSocials = ((lead.socialLinks ?? {}) as Record<string, string>) || {};
        const mergedSocials = { ...existingSocials, ...crawled.socials };
        const existingSources = ((lead.fieldSources ?? {}) as Record<string, any>) || {};

        const nextEmail = lead.businessEmail || crawled.emails[0] || null;
        const nextPhone = lead.businessPhone || crawled.phones[0] || null;
        const nextFb = lead.facebookUrl || mergedSocials.facebook || null;

        const completenessScore = this.computeCompletenessScore({
          email: nextEmail,
          phone: nextPhone,
          website: lead.website,
          socials: mergedSocials,
          location: lead.location,
          techStack: crawled.techStack,
        });

        await this.prisma.withWorkspace(organizationId, (tx) =>
          tx.lead.updateMany({
            where: { id: lead.id, organizationId },
            data: {
              businessEmail: nextEmail,
              normalizedEmail: normalizeEmail(nextEmail ?? undefined),
              businessPhone: nextPhone,
              facebookUrl: nextFb,
              socialLinks: mergedSocials as Prisma.InputJsonValue,
              fieldSources: {
                ...existingSources,
                deepCrawl: {
                  crawledAt: new Date().toISOString(),
                  pagesCrawled: crawled.pagesCrawled,
                  techStack: crawled.techStack,
                  hasPixel: crawled.hasPixel,
                  hasAnalytics: crawled.hasAnalytics,
                  hasBookingCta: crawled.hasBookingCta,
                  completenessScore,
                  allEmails: crawled.emails,
                  allPhones: crawled.phones,
                },
              } as Prisma.InputJsonValue,
            },
          }),
        );

        results.push({
          leadId: lead.id,
          businessName: lead.businessName,
          emailFound: nextEmail,
          phoneFound: nextPhone,
          whatsappFound: mergedSocials.whatsapp || null,
          techStack: crawled.techStack,
        });
      }
    }

    if (input.urls && input.urls.length > 0) {
      const batchTag =
        input.batchTag?.trim() || `URL_BATCH_${new Date().toISOString().slice(0, 10)}`;

      for (const rawUrl of input.urls.slice(0, 10)) {
        const crawled = await this.crawlWebsite(rawUrl);
        const domain = normalizeDomain(crawled.url);
        const cleanEmail = normalizeEmail(crawled.emails[0] ?? undefined);
        const businessName =
          crawled.title?.split(/[|\-–—]/)[0]?.trim() ||
          (domain ? domain.split('.')[0].toUpperCase() : rawUrl);

        const saved = await this.prisma.withWorkspace(organizationId, async (tx) => {
          const existing = domain
            ? await tx.lead.findFirst({
                where: { organizationId, normalizedDomain: domain, deletedAt: null },
              })
            : null;

          if (existing) {
            const mergedSocials = {
              ...((existing.socialLinks as Record<string, string>) || {}),
              ...crawled.socials,
            };
            const mergedSources = {
              ...((existing.fieldSources as Record<string, any>) || {}),
              batchTag,
              deepCrawl: {
                crawledAt: new Date().toISOString(),
                pagesCrawled: crawled.pagesCrawled,
                techStack: crawled.techStack,
                hasPixel: crawled.hasPixel,
                hasAnalytics: crawled.hasAnalytics,
                hasBookingCta: crawled.hasBookingCta,
                completenessScore: crawled.completenessScore,
              },
            };
            return tx.lead.update({
              where: { id: existing.id },
              data: {
                businessEmail: existing.businessEmail || cleanEmail,
                normalizedEmail: existing.normalizedEmail || cleanEmail,
                businessPhone: existing.businessPhone || crawled.phones[0] || null,
                facebookUrl: existing.facebookUrl || mergedSocials.facebook || null,
                socialLinks: mergedSocials as Prisma.InputJsonValue,
                fieldSources: mergedSources as Prisma.InputJsonValue,
              },
            });
          }

          return tx.lead.create({
            data: {
              organizationId,
              createdById: userId,
              businessName: businessName.slice(0, 180),
              normalizedBusinessName: normalizeBusinessName(businessName),
              businessCategory: input.niche?.trim() || 'Business',
              location: input.location?.trim() || null,
              city: input.location?.trim() || null,
              website: crawled.url,
              normalizedDomain: domain,
              businessEmail: cleanEmail,
              normalizedEmail: cleanEmail,
              businessPhone: crawled.phones[0] || null,
              facebookUrl: crawled.socials.facebook || null,
              socialLinks: crawled.socials as Prisma.InputJsonValue,
              fieldSources: {
                batchTag,
                deepCrawl: {
                  crawledAt: new Date().toISOString(),
                  pagesCrawled: crawled.pagesCrawled,
                  techStack: crawled.techStack,
                  hasPixel: crawled.hasPixel,
                  hasAnalytics: crawled.hasAnalytics,
                  hasBookingCta: crawled.hasBookingCta,
                  completenessScore: crawled.completenessScore,
                },
              } as Prisma.InputJsonValue,
              sourceName: 'DEEP_URL_CRAWLER',
              sourceUrl: crawled.url,
              sourceReference: batchTag,
              status: LeadStatus.NEW,
            },
          });
        });

        results.push({
          leadId: saved.id,
          businessName: saved.businessName,
          emailFound: saved.businessEmail,
          phoneFound: saved.businessPhone,
          whatsappFound: crawled.socials.whatsapp || null,
          techStack: crawled.techStack,
        });
      }
    }

    return {
      processed: results.length,
      results,
    };
  }
}
