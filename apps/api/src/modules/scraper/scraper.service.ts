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

@Injectable()
export class ScraperService {
  private readonly logger = new Logger(ScraperService.name);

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
      const response = await axios.get<string>(website, {
        timeout: 8000,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        },
      });

      const html = typeof response.data === 'string' ? response.data : '';
      const $ = cheerio.load(html);

      $('script, style, noscript').remove();
      const bodyText = $('body').text();

      const rawEmails = new Set<string>();
      $('a[href^="mailto:"]').each((_, el) => {
        const cleaned = LeadValidatorUtil.cleanCandidateEmail($(el).attr('href') || '');
        if (cleaned) rawEmails.add(cleaned);
      });

      const regexMatches =
        bodyText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
      for (const match of regexMatches) {
        const cleaned = LeadValidatorUtil.cleanCandidateEmail(match);
        if (cleaned) rawEmails.add(cleaned);
      }

      const validEmail = await this.pickFirstValidEmail(Array.from(rawEmails));
      if (!validEmail) {
        this.logger.warn(`Skipped "${businessName.trim()}" (${website}): No valid email found.`);
        return null;
      }

      const phoneMatch = bodyText.match(
        /(\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/,
      );
      const phone = phoneMatch ? phoneMatch[0].trim() : undefined;

      return {
        businessName: businessName.trim(),
        website,
        email: validEmail,
        phone,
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

  private async pickFirstValidEmail(candidates: string[]): Promise<string | null> {
    for (const candidate of candidates) {
      if (await LeadValidatorUtil.isValidLeadEmail(candidate)) {
        return candidate;
      }
    }
    return null;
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
