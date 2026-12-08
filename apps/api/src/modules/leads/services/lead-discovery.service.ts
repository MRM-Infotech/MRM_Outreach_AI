import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { LeadStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { IntegrationsService } from '../../integrations/integrations.service';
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
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly integrations?: IntegrationsService,
  ) {}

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

    const geminiKey =
      (await this.integrations?.resolveSecret(organizationId, 'GEMINI_API_KEY')) ??
      process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) {
      return this.discoverWithGeminiGrounding(
        organizationId,
        userId,
        { ...dto, niche, location, limit },
        geminiKey,
      );
    }

    const placesKey =
      (await this.integrations?.resolveSecret(organizationId, 'GOOGLE_PLACES_API_KEY')) ??
      process.env.GOOGLE_PLACES_API_KEY?.trim();
    if (placesKey) {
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
      return {
        provider: 'google_places',
        totalFound: discovery.rawFound,
        totalSaved: discovery.leadsCreated,
        leads,
      };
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
      return {
        provider: 'zero_api_http_audit',
        totalFound: dto.targetUrls.length,
        totalSaved: savedLeads.length,
        leads: savedLeads,
      };
    }

    const matched = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.findMany({
        where: {
          organizationId,
          deletedAt: null,
          OR: [
            { location: { contains: location, mode: 'insensitive' } },
            { city: { contains: location, mode: 'insensitive' } },
            { businessCategory: { contains: niche, mode: 'insensitive' } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
    );

    return {
      provider: 'workspace_index',
      totalFound: matched.length,
      totalSaved: 0,
      leads: matched,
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

Use Google Search to verify real businesses. Return ONLY a valid JSON array (no markdown backticks) where each object has:
{
  "companyName": "string",
  "email": "string or null",
  "phone": "string or null",
  "website": "string or null",
  "address": "string or null"
}`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: searchPrompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.2 },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new BadRequestException(`Gemini discovery failed (${res.status}): ${errText.slice(0, 160)}`);
    }

    const payload = (await res.json()) as any;
    const rawText: string =
      payload?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('\n') ?? '[]';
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

    const savedLeads = [];
    for (const item of parsedLeads) {
      if (!item?.companyName) continue;
      const created = await this.saveIfUnique(organizationId, userId, {
        businessName: String(item.companyName).trim(),
        businessCategory: dto.niche,
        location: dto.location,
        address: item.address ? String(item.address).trim() : null,
        businessPhone: item.phone ? String(item.phone).trim() : null,
        businessEmail: item.email ? String(item.email).trim() : null,
        website: item.website ? String(item.website).trim() : null,
        aiSummary: dto.prompt ? `Discovered via prompt: ${dto.prompt.slice(0, 140)}` : null,
        sourceName: 'GEMINI_GROUNDED_DISCOVERY',
      });
      if (created) savedLeads.push(created);
    }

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
