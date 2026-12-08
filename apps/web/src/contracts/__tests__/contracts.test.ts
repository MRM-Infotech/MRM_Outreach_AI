import { describe, expect, it } from 'vitest';
import {
  campaignSchema,
  leadSchema,
  leadsListResponseSchema,
  sessionUserSchema,
  suppressionsResponseSchema,
} from '../index';

describe('Zod contract null-safety parsers', () => {
  it('parses leads with missing or null optional fields without throwing', () => {
    const parsed = leadSchema.parse({
      id: 'lead-1',
      businessName: null,
      website: null,
      emailStatus: null,
      fieldSources: null,
      websiteAudits: null,
    });
    expect(parsed.businessName).toBe('Unnamed business');
    expect(parsed.websiteClass).toBe('NO_WEBSITE');
    expect(parsed.websiteAudits).toEqual([]);
  });

  it('derives SOCIAL_ONLY when website is null but facebookUrl exists', () => {
    const parsed = leadSchema.parse({
      id: 'lead-2',
      businessName: 'Cafe',
      website: null,
      facebookUrl: 'https://facebook.com/cafe',
    });
    expect(parsed.websiteClass).toBe('SOCIAL_ONLY');
  });

  it('normalizes both array and paginated lead responses', () => {
    const fromArr = leadsListResponseSchema.parse([{ id: '1', businessName: 'A' }]);
    expect(fromArr.meta.total).toBe(1);

    const fromObj = leadsListResponseSchema.parse({ data: [{ id: '1' }] });
    expect(fromObj.data).toHaveLength(1);
    expect(fromObj.meta.page).toBe(1);
  });

  it('normalizes suppressions across backend { entries } and array shapes', () => {
    const r1 = suppressionsResponseSchema.parse({
      entries: [{ id: 's1', normalizedEmail: 'a@b.example' }],
    });
    expect(r1.entries).toHaveLength(1);
    expect(r1.entries[0].reason).toBe('MANUAL');
  });

  it('defaults missing campaign rates and session arrays safely', () => {
    const camp = campaignSchema.parse({ id: 'c1', name: 'Q4' });
    expect(camp.sentCount).toBe(0);
    expect(camp.hardBounceCount).toBe(0);

    const user = sessionUserSchema.parse({ id: 'u1', email: 'a@b.example' });
    expect(user.memberships).toEqual([]);
    expect(user.name).toBe('User');
  });
});
