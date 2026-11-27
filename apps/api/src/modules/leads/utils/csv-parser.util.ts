import { parse } from 'csv-parse/sync';

export interface ParsedCsvRow {
  businessName: string;
  businessEmail?: string;
  website?: string;
  facebookUrl?: string;
  businessPhone?: string;
  businessCategory?: string;
  location?: string;
  normalizedEmail?: string | null;
  normalizedDomain?: string | null;
  normalizedBusinessName: string;
  problem?: string;
}

export function normalizeEmail(email?: string): string | null {
  if (!email) return null;
  const clean = email.trim().toLowerCase();
  return clean.includes('@') ? clean : null;
}

export function normalizeDomain(website?: string, email?: string): string | null {
  let raw = website || '';
  if (!raw && email && email.includes('@')) {
    raw = email.split('@')[1];
  }
  if (!raw) return null;

  let domain = raw.trim().toLowerCase();
  domain = domain.replace(/^https?:\/\//i, '');
  domain = domain.replace(/^www\./i, '');
  domain = domain.split('/')[0].split('?')[0].split(':')[0];
  return domain || null;
}

export function normalizeBusinessName(name: string): string {
  return (name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]/g, '');
}

export function parseAndMapCsv(buffer: Buffer): {
  rows: ParsedCsvRow[];
  headers: string[];
} {
  const records: Record<string, string>[] = parse(buffer, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });

  if (!records || records.length === 0) {
    return { rows: [], headers: [] };
  }

  const rawHeaders = Object.keys(records[0] || {});

  const findValue = (record: Record<string, string>, candidates: string[]): string | undefined => {
    for (const key of Object.keys(record)) {
      const cleanKey = key.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      for (const candidate of candidates) {
        if (cleanKey === candidate.toLowerCase().replace(/[^a-z0-9]/g, '')) {
          const val = record[key]?.trim();
          if (val) return val;
        }
      }
    }
    return undefined;
  };

  const rows: ParsedCsvRow[] = records.map((record) => {
    const businessName =
      findValue(record, ['Organization', 'Company', 'Business Name', 'Name', 'Business']) || '';

    const businessEmail = findValue(record, ['Email', 'Business Email', 'Contact Email']);
    const website = findValue(record, ['Website', 'URL', 'Web', 'Site']);
    const facebookUrl = findValue(record, ['Facebook', 'Facebook URL', 'FB', 'FB Page']);
    const businessPhone = findValue(record, ['Phone', 'Phone Number', 'Mobile', 'Tel']);
    const businessCategory = findValue(record, ['Category', 'Niche', 'Industry', 'Type']);
    const location = findValue(record, ['Location', 'City', 'Address', 'State', 'Country']);
    const problem = findValue(record, ['Problem', 'Pain Point', 'Issue', 'Note']);

    return {
      businessName,
      businessEmail,
      website,
      facebookUrl,
      businessPhone,
      businessCategory,
      location,
      problem,
      normalizedEmail: normalizeEmail(businessEmail),
      normalizedDomain: normalizeDomain(website, businessEmail),
      normalizedBusinessName: normalizeBusinessName(businessName),
    };
  });

  return { rows, headers: rawHeaders };
}
