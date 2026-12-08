import { BadRequestException, Injectable } from '@nestjs/common';
import { LeadStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { IntegrationsService } from '../../integrations/integrations.service';
import { DeepCrawlerService } from './deep-crawler.service';
import {
  normalizeBusinessName,
  normalizeDomain,
  normalizeEmail,
} from '../utils/csv-parser.util';

export interface ScrapePlanInput {
  niche: string;
  location: string;
  subAreas?: string[];
  prompt?: string;
  batchTag?: string;
  deepCrawl?: boolean;
}

export interface ScrapeChunkInput {
  niche: string;
  queryLocation: string;
  prompt?: string;
  batchTag: string;
  limit?: number;
  deepCrawl?: boolean;
}

interface RawCandidate {
  businessName: string;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  address?: string | null;
  rating?: number | null;
  reviewsCount?: number | null;
}

@Injectable()
export class BatchScraperService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly deepCrawler: DeepCrawlerService,
    private readonly integrations: IntegrationsService,
  ) {}

  buildGridPlan(input: ScrapePlanInput) {
    const niche = input.niche?.trim();
    const location = input.location?.trim();
    if (!niche || !location) {
      throw new BadRequestException('Niche and location are required.');
    }

    const customSubs = (input.subAreas ?? []).map((s) => s.trim()).filter(Boolean);
    const chunks =
      customSubs.length > 0
        ? customSubs.map((sub) => `${sub}, ${location}`)
        : [
            location,
            `Downtown ${location}`,
            `North ${location}`,
            `South ${location}`,
            `East ${location}`,
            `West ${location}`,
          ];

    const safeTag =
      input.batchTag?.trim() ||
      `${niche.replace(/[^a-zA-Z0-9]+/g, '_')}_${location.replace(/[^a-zA-Z0-9]+/g, '_')}_${new Date()
        .toISOString()
        .slice(0, 10)}`.slice(0, 60);

    return {
      batchTag: safeTag,
      niche,
      location,
      totalChunks: chunks.length,
      chunks: chunks.map((queryLocation, idx) => ({
        index: idx + 1,
        queryLocation,
      })),
    };
  }

  private async fetchFromSerperMaps(query: string, apiKey: string, limit: number): Promise<RawCandidate[]> {
    const res = await fetch('https://google.serper.dev/maps', {
      method: 'POST',
      headers: { 'X-API-KEY': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: query, num: Math.min(limit, 20) }),
    });
    if (!res.ok) throw new Error(`Serper Maps failed (${res.status})`);
    const data = (await res.json()) as { places?: any[] };
    return (data.places ?? []).slice(0, limit).map((p) => ({
      businessName: String(p.title || '').trim(),
      phone: p.phoneNumber ? String(p.phoneNumber).trim() : null,
      website: p.website ? String(p.website).trim() : null,
      address: p.address ? String(p.address).trim() : null,
      rating: typeof p.rating === 'number' ? p.rating : null,
      reviewsCount: typeof p.ratingCount === 'number' ? p.ratingCount : null,
    }));
  }

  private async fetchFromGooglePlaces(query: string, apiKey: string, limit: number): Promise<RawCandidate[]> {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount',
      },
      body: JSON.stringify({ textQuery: query, maxResultCount: Math.min(limit, 20) }),
    });
    if (!res.ok) throw new Error(`Google Places failed (${res.status})`);
    const data = (await res.json()) as { places?: any[] };
    return (data.places ?? []).slice(0, limit).map((p) => ({
      businessName: String(p.displayName?.text || '').trim(),
      phone: p.nationalPhoneNumber ? String(p.nationalPhoneNumber).trim() : null,
      website: p.websiteUri ? String(p.websiteUri).trim() : null,
      address: p.formattedAddress ? String(p.formattedAddress).trim() : null,
      rating: typeof p.rating === 'number' ? p.rating : null,
      reviewsCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
    }));
  }

  private async fetchFromGemini(
    niche: string,
    location: string,
    prompt: string | undefined,
    apiKey: string,
    limit: number,
  ): Promise<RawCandidate[]> {
    const queryPrompt = `Find up to ${limit} real businesses matching:
- Niche: ${niche}
- Location: ${location}
- Extra Instructions: ${prompt || 'Return verified active businesses with website, phone, and public email'}

Return ONLY a valid JSON array (no markdown):
[{"businessName":"string","email":"string|null","phone":"string|null","website":"string|null","address":"string|null"}]`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: queryPrompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.2 },
      }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Gemini search failed (${res.status}): ${txt.slice(0, 120)}`);
    }
    const payload = (await res.json()) as any;
    const rawText: string =
      payload?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('\n') ?? '[]';
    const match = rawText.match(/\[[\s\S]*\]/);
    if (!match) return [];
    const arr = JSON.parse(match[0]);
    return Array.isArray(arr) ? arr.slice(0, limit) : [];
  }

  async executeChunk(organizationId: string, userId: string, dto: ScrapeChunkInput) {
    const limit = Math.min(Math.max(Number(dto.limit) || 12, 1), 20);
    const query = `${dto.niche} in ${dto.queryLocation}`;

    const serperKey = await this.integrations.resolveSecret(organizationId, 'SERPER_API_KEY');
    const placesKey = await this.integrations.resolveSecret(organizationId, 'GOOGLE_PLACES_API_KEY');
    const geminiKey = await this.integrations.resolveSecret(organizationId, 'GEMINI_API_KEY');

    let provider = 'none';
    let candidates: RawCandidate[] = [];

    if (serperKey) {
      provider = 'serper_maps';
      candidates = await this.fetchFromSerperMaps(query, serperKey, limit);
    } else if (placesKey) {
      provider = 'google_places';
      candidates = await this.fetchFromGooglePlaces(query, placesKey, limit);
    } else if (geminiKey) {
      provider = 'gemini_grounding';
      candidates = await this.fetchFromGemini(
        dto.niche,
        dto.queryLocation,
        dto.prompt,
        geminiKey,
        limit,
      );
    } else {
      throw new BadRequestException(
        'No discovery API key found. Add SERPER_API_KEY, GOOGLE_PLACES_API_KEY, or GEMINI_API_KEY in Settings -> API Key Vault.',
      );
    }

    let createdCount = 0;
    let mergedCount = 0;
    const savedLeads = [];

    for (const item of candidates) {
      const name = String(item.businessName || '').trim();
      if (!name) continue;

      let email = normalizeEmail(item.email ?? undefined);
      let phone = item.phone?.trim() || null;
      let socials: Record<string, string> = {};
      let techStack: string[] = [];
      let crawlMeta: Record<string, any> | undefined;

      if (dto.deepCrawl && item.website && savedLeads.length < 8) {
        const crawled = await this.deepCrawler.crawlWebsite(item.website);
        if (!email && crawled.emails[0]) email = crawled.emails[0];
        if (!phone && crawled.phones[0]) phone = crawled.phones[0];
        socials = crawled.socials as Record<string, string>;
        techStack = crawled.techStack;
        crawlMeta = {
          crawledAt: new Date().toISOString(),
          techStack: crawled.techStack,
          hasPixel: crawled.hasPixel,
          hasAnalytics: crawled.hasAnalytics,
          hasBookingCta: crawled.hasBookingCta,
          completenessScore: crawled.completenessScore,
        };
      }

      const domain = normalizeDomain(item.website ?? undefined, email ?? undefined);
      const normalizedName = normalizeBusinessName(name);
      const completenessScore = this.deepCrawler.computeCompletenessScore({
        email,
        phone,
        website: item.website,
        socials,
        location: dto.queryLocation,
        techStack,
      });

      const outcome = await this.prisma.withWorkspace(organizationId, async (tx) => {
        const orConds: any[] = [];
        if (email) orConds.push({ normalizedEmail: email });
        if (domain) orConds.push({ normalizedDomain: domain });
        if (normalizedName) {
          orConds.push({ normalizedBusinessName: normalizedName, location: dto.queryLocation });
        }

        const existing =
          orConds.length > 0
            ? await tx.lead.findFirst({ where: { organizationId, deletedAt: null, OR: orConds } })
            : null;

        if (existing) {
          const mergedSocials = {
            ...((existing.socialLinks as Record<string, string>) || {}),
            ...socials,
          };
          const mergedSources = {
            ...((existing.fieldSources as Record<string, any>) || {}),
            batchTag: dto.batchTag,
            ...(crawlMeta ? { deepCrawl: crawlMeta } : {}),
            ...(item.rating ? { rating: item.rating, reviewsCount: item.reviewsCount ?? 0 } : {}),
            completenessScore,
          };
          const updated = await tx.lead.update({
            where: { id: existing.id },
            data: {
              businessEmail: existing.businessEmail || email,
              normalizedEmail: existing.normalizedEmail || email,
              businessPhone: existing.businessPhone || phone,
              website: existing.website || item.website || null,
              normalizedDomain: existing.normalizedDomain || domain,
              address: existing.address || item.address || null,
              facebookUrl: existing.facebookUrl || mergedSocials.facebook || null,
              socialLinks: mergedSocials as Prisma.InputJsonValue,
              fieldSources: mergedSources as Prisma.InputJsonValue,
              sourceReference: existing.sourceReference || dto.batchTag,
            },
          });
          return { action: 'merged' as const, lead: updated };
        }

        const created = await tx.lead.create({
          data: {
            organizationId,
            createdById: userId,
            businessName: name.slice(0, 180),
            normalizedBusinessName: normalizedName,
            businessCategory: dto.niche,
            location: dto.queryLocation,
            city: dto.queryLocation,
            address: item.address || null,
            businessPhone: phone,
            businessEmail: email,
            normalizedEmail: email,
            website: item.website || null,
            normalizedDomain: domain,
            facebookUrl: socials.facebook || null,
            socialLinks: socials as Prisma.InputJsonValue,
            fieldSources: {
              provider,
              batchTag: dto.batchTag,
              completenessScore,
              ...(crawlMeta ? { deepCrawl: crawlMeta } : {}),
              ...(item.rating ? { rating: item.rating, reviewsCount: item.reviewsCount ?? 0 } : {}),
            } as Prisma.InputJsonValue,
            sourceName: provider.toUpperCase(),
            sourceReference: dto.batchTag,
            status: LeadStatus.NEW,
          },
        });
        return { action: 'created' as const, lead: created };
      });

      if (outcome.action === 'created') createdCount++;
      else mergedCount++;
      savedLeads.push(outcome.lead);
    }

    return {
      provider,
      batchTag: dto.batchTag,
      queryLocation: dto.queryLocation,
      found: candidates.length,
      created: createdCount,
      merged: mergedCount,
      leads: savedLeads,
    };
  }
}
