import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { LeadValidatorUtil } from './utils/lead-validator.util';

export interface ScrapedLead {
  businessName: string;
  website: string;
  email: string;
  phone?: string;
}

export interface ScrapedData {
  url: string;
  hasSsl: boolean;
  emails: string[];
  phones: string[];
  socialLinks: string[];
  auditScore: number;
  title: string;
}

@Injectable()
export class ScraperService {
  private readonly logger = new Logger(ScraperService.name);
  private readonly userAgents = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  ];

  /**
   * Deep-scrapes homepage, /contact, and /about for verified emails, phones, social links, and an audit score.
   */
  async scrapeWebsite(rawUrl: string): Promise<ScrapedData> {
    const normalized = LeadValidatorUtil.normalizeWebsite(rawUrl);
    const url = normalized || (rawUrl.startsWith('http') ? rawUrl.trim() : `https://${rawUrl.trim()}`);
    const hasSsl = url.startsWith('https://');
    const base = url.replace(/\/$/, '');
    const pagesToCheck = [url, `${base}/contact`, `${base}/about`];

    const rawEmails = new Set<string>();
    const phones = new Set<string>();
    const socialLinks = new Set<string>();
    let title = '';
    let hasMetaDesc = false;

    for (const targetUrl of pagesToCheck) {
      try {
        const ua = this.userAgents[Math.floor(Math.random() * this.userAgents.length)];
        const { data } = await axios.get<string>(targetUrl, {
          timeout: 8000,
          headers: { 'User-Agent': ua },
        });

        const html = typeof data === 'string' ? data : '';
        const $ = cheerio.load(html);
        if (!title) title = $('title').text().trim();
        if ($('meta[name="description"]').attr('content')) hasMetaDesc = true;

        $('script, style, noscript').remove();
        const bodyText = $('body').text();

        $('a[href^="mailto:"]').each((_, el) => {
          const cleaned = LeadValidatorUtil.cleanCandidateEmail($(el).attr('href') || '');
          if (cleaned) rawEmails.add(cleaned);
        });

        const foundEmails =
          bodyText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
        for (const match of foundEmails) {
          const cleaned = LeadValidatorUtil.cleanCandidateEmail(match);
          if (cleaned) rawEmails.add(cleaned);
        }

        const foundPhones =
          bodyText.match(/(\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g) || [];
        foundPhones.forEach((p) => phones.add(p.trim()));

        $('a[href]').each((_, el) => {
          const href = $(el).attr('href') || '';
          if (/facebook\.com|linkedin\.com|instagram\.com|twitter\.com|x\.com/i.test(href)) {
            socialLinks.add(href);
          }
        });
      } catch {
        // Subpage might not exist; continue silently
      }
    }

    const emails = await this.filterValidEmails(Array.from(rawEmails));

    let auditScore = 20;
    if (hasSsl) auditScore += 20;
    if (title.length > 5) auditScore += 15;
    if (hasMetaDesc) auditScore += 15;
    if (emails.length > 0) auditScore += 15;
    if (socialLinks.size > 0) auditScore += 15;

    return {
      url,
      hasSsl,
      emails,
      phones: Array.from(phones),
      socialLinks: Array.from(socialLinks),
      auditScore: Math.min(100, auditScore),
      title,
    };
  }

  /**
   * Scrapes a live website for a verified email (syntax + junk filter + DNS MX) and optional phone.
   */
  async scrapeWebsiteForLead(
    businessName: string,
    rawUrl: string,
  ): Promise<ScrapedLead | null> {
    const website = LeadValidatorUtil.normalizeWebsite(rawUrl);
    if (!website || !LeadValidatorUtil.isValidBusinessName(businessName)) {
      return null;
    }

    try {
      const scraped = await this.scrapeWebsite(website);
      const validEmail = scraped.emails[0] ?? null;

      if (!validEmail) {
        this.logger.warn(`Skipped "${businessName.trim()}" (${website}): No valid email found.`);
        return null;
      }

      return {
        businessName: businessName.trim(),
        website,
        email: validEmail,
        phone: scraped.phones[0],
      };
    } catch (error: any) {
      this.logger.warn(`Failed to scrape ${website}: ${error?.message || 'request failed'}`);
      return null;
    }
  }

  /**
   * Filters a list of candidate emails through strict syntax, junk-prefix/domain, and DNS MX checks.
   */
  async filterValidEmails(candidates: string[]): Promise<string[]> {
    const valid: string[] = [];
    const seen = new Set<string>();
    for (const raw of candidates) {
      const cleaned = LeadValidatorUtil.cleanCandidateEmail(raw);
      if (!cleaned || seen.has(cleaned)) continue;
      if (await LeadValidatorUtil.isValidLeadEmail(cleaned)) {
        seen.add(cleaned);
        valid.push(cleaned);
      }
    }
    return valid;
  }

  /**
   * Filters, validates, and deduplicates raw leads by normalized domain and email.
   */
  async filterAndEnrichLeads(
    rawLeads: { businessName: string; website: string }[],
  ): Promise<ScrapedLead[]> {
    const validLeads: ScrapedLead[] = [];
    const seenEmails = new Set<string>();
    const seenDomains = new Set<string>();

    for (const item of rawLeads) {
      const lead = await this.scrapeWebsiteForLead(item.businessName, item.website);
      if (!lead) continue;
      const domainKey = lead.website.replace(/^https?:\/\/(www\.)?/i, '').toLowerCase();
      if (seenEmails.has(lead.email) || seenDomains.has(domainKey)) {
        continue;
      }
      seenEmails.add(lead.email);
      seenDomains.add(domainKey);
      validLeads.push(lead);
    }

    return validLeads;
  }
}
