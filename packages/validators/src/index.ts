import { z } from "zod";

export const leadImportSchema = z.object({
  businessName: z.string().min(1, "Business name is required"),
  contactName: z.string().optional(),
  email: z.string().email("Invalid email address").optional().or(z.literal("")),
  phone: z.string().optional(),
  website: z.string().url("Invalid website URL").optional().or(z.literal("")),
  category: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
  notes: z.string().optional(),
  customData: z.record(z.string(), z.any()).optional(),
});

export const createCampaignSchema = z.object({
  name: z.string().min(1, "Campaign name is required"),
  description: z.string().optional(),
  sendingAccountId: z.string().uuid().optional(),
  dailyLimit: z.number().int().min(1).max(2000).default(50),
  scheduledAt: z.string().datetime().optional(),
});

export const createEmailDraftSchema = z.object({
  leadId: z.string().uuid(),
  contactId: z.string().uuid().optional(),
  templateId: z.string().uuid().optional(),
  subject: z.string().min(1, "Subject is required"),
  body: z.string().min(1, "Body is required"),
});

export const suppressionSchema = z.object({
  email: z.string().email(),
  reason: z.enum(["UNSUBSCRIBED", "HARD_BOUNCE", "COMPLAINT", "MANUAL", "INVALID_EMAIL"]),
  details: z.string().optional(),
});

export type LeadImportInput = z.infer<typeof leadImportSchema>;
export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type CreateEmailDraftInput = z.infer<typeof createEmailDraftSchema>;
export type SuppressionInput = z.infer<typeof suppressionSchema>;
