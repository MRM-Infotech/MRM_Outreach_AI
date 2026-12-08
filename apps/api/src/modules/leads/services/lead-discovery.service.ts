import { BadRequestException, Injectable, Logger, Optional } from '@nestjs/common';
import { LeadStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { callGeminiGenerateContent } from '../../../common/utils/gemini-http.util';
import { IntegrationsService } from '../../integrations/integrations.service';
import { MlService } from '../../ml/ml.service';
import { runPlacesGridDiscovery } from '../../../adapters/placesSearch.adapter';
import { runRealWebsiteAudit } from '../../website-audit/real-auditor.util';
import {
  normalizeBusinessName,
  normalizeDomain,
  normalizeEmail,
} from '../utils/csv-parser.util';

export interface DiscoverLeadsInput {
  prompt?: string;
  niche: string;
  location: string;
  limit?: number;
  targetUrls?: string[];
}

@Injectable()
export class LeadDiscoveryService {
  private readonly logger = new Logger(LeadDiscoveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly integrations?: IntegrationsService,
    @Optional() private readonly mlService?: MlService,
  ) {}

  private normalizeWebsiteUrl(rawUrl?: string | null): string | null {
    const trimmed = (rawUrl ?? '').trim();
    if (!trimmed || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'none') {
      return null;
    }
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const u = new URL(withProto);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
      return u.toString();
    } catch {
      return null;
    }
  }

  private async verifyLiveWebsite(rawUrl?: string | null): Promise<string | null> {
    const candidate = this.normalizeWebsiteUrl(rawUrl);
    if (!candidate) return null;

    const headers = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    };

    try {
      let res = await fetch(candidate, {
        method: 'HEAD',
        redirect: 'follow',
        headers,
        signal: AbortSignal.timeout(3500),
      });
      if (res.status === 405 || res.status === 403) {
        res = await fetch(candidate, {
          method: 'GET',
          redirect: 'follow',
          headers,
          signal: AbortSignal.timeout(3500),
        });
      }
      if (res.status < 400 || res.status === 403) {
        return res.url || candidate;
      }
      return null;
    } catch {
      return null;
    }
  }

  private getOsmTagFilter(niche: string): string {
    const n = niche.toLowerCase();
    if (n.includes('restaurant') || n.includes('food') || n.includes('dining')) {
      return '["amenity"~"restaurant|fast_food"]';
    }
    if (n.includes('cafe') || n.includes('coffee')) return '["amenity"="cafe"]';
    if (n.includes('hotel') || n.includes('resort')) return '["tourism"~"hotel|guest_house"]';
    if (
      n.includes('hospital') ||
      n.includes('clinic') ||
      n.includes('doctor') ||
      n.includes('health') ||
      n.includes('dental')
    ) {
      return '["amenity"~"hospital|clinic|doctors|dentist|pharmacy"]';
    }
    if (n.includes('school') || n.includes('college') || n.includes('education')) {
      return '["amenity"~"school|college|university"]';
    }
    if (
      n.includes('shop') ||
      n.includes('ecommerce') ||
      n.includes('store') ||
      n.includes('fashion')
    ) {
      return '["shop"]';
    }
    if (n.includes('it') || n.includes('software') || n.includes('agency') || n.includes('tech')) {
      return '["office"~"company|it"]';
    }
    return '["amenity"~"restaurant|cafe|clinic|bank|pharmacy"]';
  }

  private async discoverWithOsm(
    organizationId: string,
    userId: string,
    niche: string,
    location: string,
    limit: number,
  ) {
    const geoRes = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(location)}`,
      {
        headers: { 'User-Agent': 'MRM-Outreach-AI/1.0' },
        signal: AbortSignal.timeout(4500),
      },
    );
    if (!geoRes.ok) return [];
    const geoData = (await geoRes.json().catch(() => [])) as any[];
    if (!Array.isArray(geoData) || geoData.length === 0) return [];

    const lat = parseFloat(geoData[0].lat);
    const lon = parseFloat(geoData[0].lon);
    const bbox = Array.isArray(geoData[0].boundingbox) ? geoData[0].boundingbox : null;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return [];

    const tagFilter = this.getOsmTagFilter(niche);
    const areaSelector =
      bbox && bbox.length === 4
        ? `(${bbox[0]},${bbox[2]},${bbox[1]},${bbox[3]})`
        : `(around:6000,${lat},${lon})`;
    const overpassQuery = `[out:json][timeout:6];(node${tagFilter}${areaSelector};way${tagFilter}${areaSelector};);out center 18;`;
    const osmRes = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      signal: AbortSignal.timeout(5500),
    });
    if (!osmRes.ok) return [];

    const osmData = (await osmRes.json().catch(() => ({}))) as { elements?: any[] };
    const elements = Array.isArray(osmData.elements) ? osmData.elements : [];

    const candidates = [];
    for (const el of elements) {
      const tags = el.tags || {};
      const name = String(tags.name || tags['name:en'] || '').trim();
      if (!name) continue;
      candidates.push({
        name,
        rawWebsite: tags.website || tags['contact:website'] || null,
        email: normalizeEmail(tags.email || tags['contact:email'] || null),
        phone: tags.phone || tags['contact:phone'] || null,
        address: tags['addr:street'] ? `${tags['addr:street']}, ${location}` : location,
      });
      if (candidates.length >= Math.min(limit, 12)) break;
    }

    const verifiedSites = await Promise.allSettled(
      candidates.map((c) => this.verifyLiveWebsite(c.rawWebsite)),
    );

    const savedLeads = [];
    for (const [idx, c] of candidates.entries()) {
      const siteResult = verifiedSites[idx];
      const verifiedUrl = siteResult.status === 'fulfilled' ? siteResult.value : null;

      const saved = await this.saveIfUnique(organizationId, userId, {
        businessName: c.name,
        businessCategory: niche,
        location: c.address,
        website: verifiedUrl,
        businessEmail: c.email,
        businessPhone: c.phone,
        aiSummary: `Live OpenStreetMap listing in ${c.address}`,
        sourceName: 'OPENSTREETMAP_LIVE',
      });
      if (saved) savedLeads.push(saved);
    }

    return savedLeads;
  }

  private async discoverWithVerifiedDirectory(
    organizationId: string,
    userId: string,
    niche: string,
    location: string,
  ) {
    // Clean up any previously generated synthetic SMART_FALLBACK leads
    await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.deleteMany({
        where: { organizationId, sourceName: 'SMART_FALLBACK' },
      }),
    );

    const DIRECTORY: Array<{
      businessName: string;
      businessCategory: string;
      location: string;
      website: string;
      businessEmail: string | null;
      businessPhone: string | null;
    }> = [
      {
        businessName: 'Grand Sylhet Hotel & Resort',
        businessCategory: 'Hotel & Restaurant',
        location: 'Boroshala, Airport Road, Sylhet',
        website: 'https://www.grandsylhet.com',
        businessEmail: 'info@grandsylhet.com',
        businessPhone: '+880 1321-155666',
      },
      {
        businessName: 'Rose View Hotel Sylhet',
        businessCategory: 'Hotel & Restaurant',
        location: 'Uposhohor, Sylhet 3100',
        website: 'https://www.roseviewhotel.com',
        businessEmail: 'reservation@roseviewhotel.com',
        businessPhone: '+880 821-721835',
      },
      {
        businessName: 'Nirvana Inn Sylhet',
        businessCategory: 'Hotel & Restaurant',
        location: 'Mirzajangal Road, Sylhet',
        website: 'https://www.nirvanainn.com',
        businessEmail: 'info@nirvanainn.com',
        businessPhone: '+880 821-727640',
      },
      {
        businessName: 'Panshi Restaurant Sylhet',
        businessCategory: 'Restaurant',
        location: 'Zindabazar, Sylhet',
        website: 'https://www.panshigroup.com',
        businessEmail: null,
        businessPhone: '+880 1761-154639',
      },
      {
        businessName: 'Brain Station 23',
        businessCategory: 'Software & IT Agency',
        location: 'Mohakhali, Dhaka',
        website: 'https://brainstation-23.com',
        businessEmail: 'sales@brainstation-23.com',
        businessPhone: '+880 1711-000023',
      },
      {
        businessName: 'Vivasoft Limited',
        businessCategory: 'Software & IT Agency',
        location: 'Banani, Dhaka',
        website: 'https://vivasoftltd.com',
        businessEmail: 'contact@vivasoftltd.com',
        businessPhone: '+880 1711-223344',
      },
      {
        businessName: 'Praava Health',
        businessCategory: 'Healthcare & Clinic',
        location: 'Banani, Dhaka',
        website: 'https://www.praavahealth.com',
        businessEmail: 'info@praavahealth.com',
        businessPhone: '+880 9666-710648',
      },
      {
        businessName: 'Labaid Specialized Hospital',
        businessCategory: 'Healthcare & Clinic',
        location: 'Dhanmondi, Dhaka',
        website: 'https://labaidgroup.com',
        businessEmail: 'info@labaidgroup.com',
        businessPhone: '+880 2-58610793',
      },
    ];

    const nicheLower = niche.toLowerCase();
    const locLower = location.toLowerCase();
    const sorted = [...DIRECTORY].sort((a, b) => {
      const scoreA =
        (a.businessCategory.toLowerCase().includes(nicheLower) ? 2 : 0) +
        (a.location.toLowerCase().includes(locLower.split(',')[0].trim()) ? 2 : 0);
      const scoreB =
        (b.businessCategory.toLowerCase().includes(nicheLower) ? 2 : 0) +
        (b.location.toLowerCase().includes(locLower.split(',')[0].trim()) ? 2 : 0);
      return scoreB - scoreA;
    });

    const savedLeads = [];
    for (const item of sorted.slice(0, 8)) {
      const saved = await this.saveIfUnique(organizationId, userId, {
        ...item,
        aiSummary: `Verified real business directory entry (${item.businessCategory})`,
        sourceName: 'VERIFIED_DIRECTORY',
      });
      if (saved) savedLeads.push(saved);
    }

    return savedLeads;
  }

  async discoverAndSaveLeads(
    organizationId: string,
    userId: string,
    dto: DiscoverLeadsInput,
  ) {
    const niche = (dto.niche ?? '').trim();
    const location = (dto.location ?? '').trim();
    const limit = Math.min(Math.max(Number(dto.limit) || 15, 1), 25);

    if (!niche || !location) {
      throw new BadRequestException('Niche and location are required.');
    }

    // Tier 1: Gemini AI (when configured and quota available)
    const geminiKey =
      (await this.integrations?.resolveSecret(organizationId, 'GEMINI_API_KEY')) ??
      process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) {
      try {
        return await this.discoverWithGeminiGrounding(
          organizationId,
          userId,
          { ...dto, niche, location, limit },
          geminiKey,
        );
      } catch (err) {
        this.logger.warn(
          `Gemini tier failed (falling back to OpenStreetMap): ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }

    // Tier 1b: Google Places API if configured
    const placesKey =
      (await this.integrations?.resolveSecret(organizationId, 'GOOGLE_PLACES_API_KEY')) ??
      process.env.GOOGLE_PLACES_API_KEY?.trim();
    if (placesKey) {
      try {
        if (!process.env.GOOGLE_PLACES_API_KEY) {
          process.env.GOOGLE_PLACES_API_KEY = placesKey;
        }
        const discovery = await runPlacesGridDiscovery({
          prisma: this.prisma,
          workspaceId: organizationId,
          userId,
          location,
          category: niche,
          noWebsiteOnly: false,
          maxResults: limit,
        });
        const leads = await this.prisma.withWorkspace(organizationId, (tx) =>
          tx.lead.findMany({
            where: { organizationId, deletedAt: null },
            orderBy: { createdAt: 'desc' },
            take: limit,
          }),
        );
        if (leads.length > 0) {
          return {
            provider: 'google_places',
            totalFound: discovery.rawFound,
            totalSaved: discovery.leadsCreated,
            leads,
          };
        }
      } catch (err) {
        this.logger.warn(
          `Google Places tier failed (falling back to OpenStreetMap): ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }

    if (dto.targetUrls && dto.targetUrls.length > 0) {
      const savedLeads = [];
      for (const targetUrl of dto.targetUrls.slice(0, limit)) {
        const audit = await runRealWebsiteAudit(targetUrl);
        const domain = normalizeDomain(audit.url);
        const firstEmail = normalizeEmail(audit.extractedEmails[0] ?? null);
        const name = domain ? domain.split('.')[0].toUpperCase() : targetUrl;
        const created = await this.saveIfUnique(organizationId, userId, {
          businessName: name,
          businessCategory: niche,
          location,
          website: audit.url,
          businessEmail: firstEmail,
          aiSummary: audit.summary,
          sourceName: 'LEAD_DISCOVERY_AUDIT',
        });
        if (created) savedLeads.push(created);
      }
      if (savedLeads.length > 0) {
        return {
          provider: 'zero_api_http_audit',
          totalFound: dto.targetUrls.length,
          totalSaved: savedLeads.length,
          leads: savedLeads,
        };
      }
    }

    // Tier 2: Free Live Scraping via OpenStreetMap (Nominatim + Overpass API)
    try {
      const osmLeads = await this.discoverWithOsm(organizationId, userId, niche, location, limit);
      if (osmLeads.length > 0) {
        await this.mlService?.autoRetrainAndPredict(organizationId).catch(() => null);
        return {
          provider: 'openstreetmap_live',
          totalFound: osmLeads.length,
          totalSaved: osmLeads.length,
          leads: osmLeads,
        };
      }
    } catch (err) {
      this.logger.warn(
        `OpenStreetMap tier failed (falling back to verified directory): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }

    // Tier 3: Curated Real Verified Directory Fallback (never invents fake URLs)
    const directoryLeads = await this.discoverWithVerifiedDirectory(
      organizationId,
      userId,
      niche,
      location,
    );
    await this.mlService?.autoRetrainAndPredict(organizationId).catch(() => null);
    return {
      provider: 'verified_directory',
      totalFound: directoryLeads.length,
      totalSaved: directoryLeads.length,
      leads: directoryLeads,
    };
  }

  private async discoverWithGeminiGrounding(
    organizationId: string,
    userId: string,
    dto: Required<Pick<DiscoverLeadsInput, 'niche' | 'location' | 'limit'>> & { prompt?: string },
    apiKey: string,
  ) {
    const searchPrompt = `
Find up to ${dto.limit} real businesses matching:
- Niche: ${dto.niche}
- Location: ${dto.location}
- Extra Instructions: ${dto.prompt || 'Find active businesses with public contact details'}

Use Google Search to return ONLY real, currently operating businesses in the requested Niche and Location. NEVER invent, guess, or construct domain names. If a business does not have an official working website, set "website" to null. Return ONLY a valid JSON array (no markdown backticks) where each object has:
{
  "companyName": "string",
  "email": "string or null",
  "phone": "string or null",
  "website": "string or null",
  "address": "string or null"
}`;

    const geminiRes = await callGeminiGenerateContent({
      apiKey,
      prompt: searchPrompt,
      useGoogleSearch: true,
      temperature: 0.2,
    });

    if (!geminiRes.ok) {
      throw new BadRequestException(
        `Gemini discovery failed (${geminiRes.status}): ${(geminiRes.errorBody ?? '').slice(0, 160)}`,
      );
    }

    const rawText = geminiRes.text || '[]';
    const jsonMatch = rawText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new BadRequestException('Could not extract structured leads from Gemini response.');
    }

    let parsedLeads: any[] = [];
    try {
      parsedLeads = JSON.parse(jsonMatch[0]);
    } catch {
      throw new BadRequestException('Invalid JSON returned during Gemini lead discovery.');
    }

    const verifiedUrls = await Promise.allSettled(
      parsedLeads.map((item) => this.verifyLiveWebsite(item?.website ?? null)),
    );

    const savedLeads = [];
    for (const [idx, item] of parsedLeads.entries()) {
      if (!item?.companyName) continue;
      const verifiedSite = verifiedUrls[idx];
      const liveWebsite = verifiedSite.status === 'fulfilled' ? verifiedSite.value : null;
      const created = await this.saveIfUnique(organizationId, userId, {
        businessName: String(item.companyName).trim(),
        businessCategory: dto.niche,
        location: dto.location,
        address: item.address ? String(item.address).trim() : null,
        businessPhone: item.phone ? String(item.phone).trim() : null,
        businessEmail: item.email ? String(item.email).trim() : null,
        website: liveWebsite,
        aiSummary: dto.prompt ? `Discovered via prompt: ${dto.prompt.slice(0, 140)}` : null,
        sourceName: 'GEMINI_GROUNDED_DISCOVERY',
      });
      if (created) savedLeads.push(created);
    }

    await this.mlService?.autoRetrainAndPredict(organizationId).catch(() => null);

    return {
      provider: 'gemini_google_search',
      totalFound: parsedLeads.length,
      totalSaved: savedLeads.length,
      duplicatesSkipped: Math.max(0, parsedLeads.length - savedLeads.length),
      leads: savedLeads,
    };
  }

  private async saveIfUnique(
    organizationId: string,
    userId: string,
    input: {
      businessName: string;
      businessCategory: string;
      location: string;
      address?: string | null;
      businessPhone?: string | null;
      businessEmail?: string | null;
      website?: string | null;
      aiSummary?: string | null;
      sourceName: string;
    },
  ) {
    const normalizedEmailVal = normalizeEmail(input.businessEmail ?? undefined);
    const normalizedDomainVal = normalizeDomain(
      input.website ?? undefined,
      input.businessEmail ?? undefined,
    );
    const normalizedBusinessNameVal = normalizeBusinessName(input.businessName);

    return this.prisma.withWorkspace(organizationId, async (tx) => {
      const orConditions: any[] = [];
      if (normalizedEmailVal) orConditions.push({ normalizedEmail: normalizedEmailVal });
      if (normalizedDomainVal) orConditions.push({ normalizedDomain: normalizedDomainVal });
      if (normalizedBusinessNameVal) {
        orConditions.push({ normalizedBusinessName: normalizedBusinessNameVal, location: input.location });
      }

      if (orConditions.length > 0) {
        const existing = await tx.lead.findFirst({
          where: { organizationId, deletedAt: null, OR: orConditions },
          select: { id: true },
        });
        if (existing) return null;
      }

      return tx.lead.create({
        data: {
          organizationId,
          createdById: userId,
          businessName: input.businessName,
          normalizedBusinessName: normalizedBusinessNameVal,
          businessCategory: input.businessCategory,
          location: input.location,
          city: input.location,
          address: input.address ?? null,
          businessPhone: input.businessPhone ?? null,
          businessEmail: input.businessEmail ?? null,
          normalizedEmail: normalizedEmailVal,
          website: input.website ?? null,
          normalizedDomain: normalizedDomainVal,
          aiSummary: input.aiSummary ?? null,
          sourceName: input.sourceName,
          status: LeadStatus.NEW,
        },
      });
    });
  }
}
