export interface SupportedFieldOption {
  key: string;
  label: string;
  group: 'Business' | 'Contact' | 'Email Analysis' | 'Web & Social';
  sampleValue: string;
  aliases: string[];
}

export const SUPPORTED_FIELDS: SupportedFieldOption[] = [
  {
    key: 'businessName',
    label: 'Business Name',
    group: 'Business',
    sampleValue: 'Dhaka Spice Bistro',
    aliases: ['business', 'business name', 'company', 'company name', 'name', 'store'],
  },
  {
    key: 'category',
    label: 'Category',
    group: 'Business',
    sampleValue: 'Restaurant',
    aliases: ['category', 'industry', 'niche', 'type', 'business category'],
  },
  {
    key: 'status',
    label: 'Lead Status',
    group: 'Business',
    sampleValue: 'QUALIFIED',
    aliases: ['status', 'lead status', 'stage'],
  },
  {
    key: 'email',
    label: 'Email Address',
    group: 'Contact',
    sampleValue: 'hello@dhakaspice.com',
    aliases: ['email', 'email address', 'contact email', 'mail', 'e-mail'],
  },
  {
    key: 'phone',
    label: 'Phone Number',
    group: 'Contact',
    sampleValue: '+880 1711-000123',
    aliases: ['phone', 'phone number', 'telephone', 'mobile', 'contact number'],
  },
  {
    key: 'address',
    label: 'Street Address',
    group: 'Contact',
    sampleValue: 'Road 27, Dhanmondi',
    aliases: ['address', 'street', 'street address', 'location', 'full address'],
  },
  {
    key: 'city',
    label: 'City',
    group: 'Contact',
    sampleValue: 'Dhaka',
    aliases: ['city', 'area', 'town'],
  },
  {
    key: 'country',
    label: 'Country',
    group: 'Contact',
    sampleValue: 'Bangladesh',
    aliases: ['country', 'nation'],
  },
  {
    key: 'emailStatus',
    label: 'Email Validation Status',
    group: 'Email Analysis',
    sampleValue: 'VALID',
    aliases: ['email status', 'validation status', 'email valid', 'verified'],
  },
  {
    key: 'emailReasonCode',
    label: 'Email Reason Code',
    group: 'Email Analysis',
    sampleValue: 'SYNTAX_AND_MX_PASSED',
    aliases: ['reason', 'reason code', 'email reason'],
  },
  {
    key: 'emailCheckedAt',
    label: 'Email Checked Date',
    group: 'Email Analysis',
    sampleValue: '2026-12-03T12:00:00.000Z',
    aliases: ['checked at', 'check date', 'verified at', 'email checked at'],
  },
  {
    key: 'websiteUrl',
    label: 'Website URL',
    group: 'Web & Social',
    sampleValue: 'https://dhakaspice.com',
    aliases: ['website', 'website url', 'url', 'site', 'domain', 'web'],
  },
  {
    key: 'facebookUrl',
    label: 'Facebook Link',
    group: 'Web & Social',
    sampleValue: 'https://facebook.com/dhakaspice',
    aliases: ['facebook', 'facebook link', 'facebook url', 'fb', 'fb page'],
  },
  {
    key: 'linkedinUrl',
    label: 'LinkedIn Link',
    group: 'Web & Social',
    sampleValue: 'https://linkedin.com/company/dhakaspice',
    aliases: ['linkedin', 'linkedin link', 'linkedin url'],
  },
];

export const SUPPORTED_FIELD_MAP = new Map(
  SUPPORTED_FIELDS.map((field) => [field.key, field]),
);

export function autoMapHeader(header: string): string | null {
  const normalized = header.trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (!normalized) return null;

  for (const field of SUPPORTED_FIELDS) {
    if (
      field.key.toLowerCase() === normalized ||
      field.label.toLowerCase() === normalized ||
      field.aliases.includes(normalized)
    ) {
      return field.key;
    }
  }
  return null;
}

export function parseCsvHeaderLine(line: string): string[] {
  const headers: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      headers.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  headers.push(current.trim());
  return headers.filter(Boolean).slice(0, 40);
}
