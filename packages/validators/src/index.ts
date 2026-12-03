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

export const createScrapeJobSchema = z.object({
  targetUrls: z
    .array(
      z
        .string()
        .trim()
        .url("Each target URL must be a valid URL")
        .refine(
          (val) => {
            try {
              const u = new URL(val);
              return u.protocol === "http:" || u.protocol === "https:";
            } catch {
              return false;
            }
          },
          { message: "Only http and https URLs are allowed" },
        ),
    )
    .min(1, "At least 1 URL is required")
    .max(25, "Maximum 25 target URLs allowed per job"),
  enqueueEnrichment: z.boolean().optional().default(false),
});

export const queryLeadsSchema = z.object({
  search: z.string().trim().max(200).optional(),
  status: z
    .enum([
      "NEW",
      "READY",
      "ANALYZED",
      "QUALIFIED",
      "CONTACTED",
      "REPLIED",
      "CONVERTED",
      "NOT_INTERESTED",
      "INVALID",
    ])
    .optional(),
  category: z.string().trim().max(120).optional(),
  location: z.string().trim().max(120).optional(),
  hasEmail: z.enum(["true", "false"]).optional(),
  hasWebsite: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateLeadSchema = z
  .object({
    businessName: z.string().trim().min(1).max(200).optional(),
    businessEmail: z.string().trim().email().max(254).optional().or(z.literal("")),
    website: z.string().trim().url().max(500).optional().or(z.literal("")),
    facebookUrl: z.string().trim().url().max(500).optional().or(z.literal("")),
    businessPhone: z.string().trim().max(50).optional(),
    businessCategory: z.string().trim().max(120).optional(),
    location: z.string().trim().max(200).optional(),
    country: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    city: z.string().trim().max(100).optional(),
    postalCode: z.string().trim().max(30).optional(),
    problem: z.string().trim().max(2000).optional(),
    aiSummary: z.string().trim().max(4000).optional(),
    status: z
      .enum([
        "NEW",
        "READY",
        "ANALYZED",
        "QUALIFIED",
        "CONTACTED",
        "REPLIED",
        "CONVERTED",
        "NOT_INTERESTED",
        "INVALID",
      ])
      .optional(),
  })
  .strict();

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
  reason: z.enum(["UNSUBSCRIBED", "HARD_BOUNCE", "COMPLAINT", "SES_COMPLAINT", "MANUAL", "INVALID_EMAIL"]),
  details: z.string().optional(),
});

export type LeadImportInput = z.infer<typeof leadImportSchema>;
export type CreateScrapeJobInput = z.infer<typeof createScrapeJobSchema>;
export type QueryLeadsInput = z.infer<typeof queryLeadsSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type CreateEmailDraftInput = z.infer<typeof createEmailDraftSchema>;
export type SuppressionInput = z.infer<typeof suppressionSchema>;
