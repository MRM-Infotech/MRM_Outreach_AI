import { LeadStatus, Prisma, PrismaClient } from '@prisma/client';
import { withWorkspace } from '../prisma/tenant-prisma';

const PLACES_ENDPOINT = 'https://places.googleapis.com/v1/places:searchText';
const PLACES_TIMEOUT_MS = 10000;
const MAX_SUB_QUERIES = 9; // Caps API cost per agent run

// Minimal field mask to keep Google Places billing controlled
const PLACES_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.nationalPhoneNumber',
  'places.internationalPhoneNumber',
  'places.websiteUri',
  'places.primaryTypeDisplayName',
].join(',');

interface GooglePlaceItem {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  primaryTypeDisplayName?: { text?: string };
}

interface GooglePlacesTextSearchResponse {
  places?: GooglePlaceItem[];
}

export interface GridDiscoveryInput {
  prisma: PrismaClient;
  workspaceId: string;
  userId: string | null;
  location: string;
  category: string;
  subAreas?: string[];
  noWebsiteOnly?: boolean;
  maxResults?: number;
}

export interface GridDiscoveryResult {
  queriesExecuted: number;
  rawFound: number;
  duplicatesMerged: number;
  filteredOut: number;
  leadsCreated: number;
  limitApplied: number;
}

/**
 * Splits a broad city/location search into multiple sub-area queries so results
 * exceed single-call Places limits (Proposal v1.1 Section 5.3 & Section 13).
 */
export function buildAreaSearchQueries(
  location: string,
  category: string,
  explicitSubAreas?: string[],
): string[] {
  const cleanLocation = location.trim();
  const cleanCategory = category.trim() || 'business';

  if (explicitSubAreas && explicitSubAreas.length > 0) {
    return explicitSubAreas
      .map((area) => `${cleanCategory} in ${area.trim()}, ${cleanLocation}`)
      .slice(0, MAX_SUB_QUERIES);
  }

  // Default compass + central sub-area split for large cities
  const sectors = ['central', 'north', 'south', 'east', 'west'];
  return sectors.map((sector) => `${cleanCategory} in ${sector} ${cleanLocation}`);
}

function normalizeDedupeKey(name: string, address?: string | null): string {
  return `${name.trim().toLowerCase()}|${(address ?? '').trim().toLowerCase()}`;
}

function extractDomain(url?: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return null;
  }
}

async function fetchPlacesForQuery(
  textQuery: string,
  apiKey: string,
  pageSize: number,
): Promise<GooglePlaceItem[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PLACES_TIMEOUT_MS);

  try {
    const res = await fetch(PLACES_ENDPOINT, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': PLACES_FIELD_MASK,
      },
      body: JSON.stringify({
        textQuery,
        pageSize: Math.min(Math.max(pageSize, 1), 20),
      }),
    });

    if (!res.ok) {
      throw new Error(`Places provider returned HTTP ${res.status}`);
    }

    const data = (await res.json()) as GooglePlacesTextSearchResponse;
    return data.places ?? [];
  } finally {
    clearTimeout(timer);
  }
}

export async function runPlacesGridDiscovery(
  input: GridDiscoveryInput,
): Promise<GridDiscoveryResult> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    throw new Error('GOOGLE_PLACES_API_KEY is not configured on the server');
  }

  const limitApplied = Math.min(Math.max(input.maxResults ?? 60, 1), 200);
  const queries = buildAreaSearchQueries(input.location, input.category, input.subAreas);
  const perQuerySize = Math.min(20, Math.ceil(limitApplied / queries.length) + 5);

  const seenPlaceIds = new Set<string>();
  const seenKeys = new Set<string>();
  const uniquePlaces: GooglePlaceItem[] = [];

  let rawFound = 0;
  let duplicatesMerged = 0;
  let filteredOut = 0;

  for (const query of queries) {
    if (uniquePlaces.length >= limitApplied) break;

    const batch = await fetchPlacesForQuery(query, apiKey, perQuerySize);
    rawFound += batch.length;

    for (const place of batch) {
      const name = place.displayName?.text?.trim();
      if (!name) continue;

      const placeId = place.id ?? '';
      const fallbackKey = normalizeDedupeKey(name, place.formattedAddress);

      if ((placeId && seenPlaceIds.has(placeId)) || seenKeys.has(fallbackKey)) {
        duplicatesMerged += 1;
        continue;
      }

      if (input.noWebsiteOnly && place.websiteUri) {
        filteredOut += 1;
        continue;
      }

      if (placeId) seenPlaceIds.add(placeId);
      seenKeys.add(fallbackKey);
      uniquePlaces.push(place);

      if (uniquePlaces.length >= limitApplied) break;
    }
  }

  const organizationId = input.workspaceId;
  // Persist deduplicated leads inside workspace RLS transaction
  let leadsCreated = 0;

  await withWorkspace(input.prisma, organizationId, async (tx) => {
    const existingLeads = await tx.lead.findMany({
      where: { organizationId, deletedAt: null },
      select: { businessName: true, address: true },
    });

    const dbKeys = new Set(
      existingLeads
        .filter((l) => l.businessName)
        .map((l) => normalizeDedupeKey(l.businessName, l.address)),
    );

    const nowIso = new Date().toISOString();

    for (const place of uniquePlaces) {
      const businessName = place.displayName!.text!.trim().slice(0, 200);
      const address = place.formattedAddress?.trim().slice(0, 500) ?? null;
      const key = normalizeDedupeKey(businessName, address);

      if (dbKeys.has(key)) {
        duplicatesMerged += 1;
        continue;
      }
      dbKeys.add(key);

      const businessPhone =
        (place.internationalPhoneNumber ?? place.nationalPhoneNumber)?.trim().slice(0, 50) ??
        null;
      const website = place.websiteUri?.trim().slice(0, 2048) ?? null;
      const businessCategory =
        (place.primaryTypeDisplayName?.text ?? input.category).trim().slice(0, 120) || null;

      // Proposal v1.1 rule: record field-level provenance; never fabricate email from Places
      const fieldSources: Record<string, { source: string; confidence: number; fetchedAt: string }> =
        {
          businessName: { source: 'google_places', confidence: 0.98, fetchedAt: nowIso },
        };
      if (businessPhone) {
        fieldSources.phone = { source: 'google_places', confidence: 0.95, fetchedAt: nowIso };
      }
      if (address) {
        fieldSources.address = { source: 'google_places', confidence: 0.95, fetchedAt: nowIso };
      }
      if (website) {
        fieldSources.websiteUrl = { source: 'google_places', confidence: 0.95, fetchedAt: nowIso };
      }

      await tx.lead.create({
        data: {
          organizationId,
          createdById: input.userId,
          businessEmail: null, // Google Places is NOT an email source
          normalizedEmail: null,
          businessName,
          normalizedBusinessName: businessName.toLowerCase(),
          businessCategory,
          businessPhone,
          address,
          city: input.location.trim().slice(0, 120),
          website,
          normalizedDomain: extractDomain(website),
          sourceName: 'google_places',
          sourceReference: place.id ?? null,
          fieldSources: fieldSources as Prisma.InputJsonValue,
          status: LeadStatus.NEW,
        },
      });

      leadsCreated += 1;
    }
  });

  return {
    queriesExecuted: queries.length,
    rawFound,
    duplicatesMerged,
    filteredOut,
    leadsCreated,
    limitApplied,
  };
}
