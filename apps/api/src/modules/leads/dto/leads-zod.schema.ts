import { z } from 'zod';
import { LeadStatus } from '@prisma/client';

export const queryLeadsZodSchema = z.object({
  search: z.string().trim().max(200).optional(),
  status: z.nativeEnum(LeadStatus).optional(),
  category: z.string().trim().max(120).optional(),
  location: z.string().trim().max(120).optional(),
  hasEmail: z.enum(['true', 'false']).optional(),
  hasWebsite: z.enum(['true', 'false']).optional(),
  emailStatus: z.string().trim().max(40).optional(),
  websiteClass: z.string().trim().max(40).optional(),
  source: z.string().trim().max(80).optional(),
  sortBy: z.enum(['createdAt', 'businessName', 'city']).optional(),
  sortDir: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateLeadZodSchema = z
  .object({
    businessName: z.string().trim().min(1).max(200).optional(),
    businessEmail: z.string().trim().email().max(254).optional().or(z.literal('')),
    website: z.string().trim().url().max(500).optional().or(z.literal('')),
    facebookUrl: z.string().trim().url().max(500).optional().or(z.literal('')),
    businessPhone: z.string().trim().max(50).optional(),
    businessCategory: z.string().trim().max(120).optional(),
    location: z.string().trim().max(200).optional(),
    country: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    city: z.string().trim().max(100).optional(),
    postalCode: z.string().trim().max(30).optional(),
    problem: z.string().trim().max(2000).optional(),
    aiSummary: z.string().trim().max(4000).optional(),
    status: z.nativeEnum(LeadStatus).optional(),
  })
  .strict();

export const validateLeadEmailsSchema = z.object({
  leadIds: z.array(z.string().uuid()).min(1).max(200),
});

export type QueryLeadsZodDto = z.infer<typeof queryLeadsZodSchema>;
export type UpdateLeadZodDto = z.infer<typeof updateLeadZodSchema>;
export type ValidateLeadEmailsDto = z.infer<typeof validateLeadEmailsSchema>;
