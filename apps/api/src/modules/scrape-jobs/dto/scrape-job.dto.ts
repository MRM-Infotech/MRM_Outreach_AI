import { z } from 'zod';

export const createScrapeJobSchema = z.object({
  targetUrls: z
    .array(
      z
        .string()
        .trim()
        .url('Each target URL must be a valid URL')
        .refine(
          (val) => {
            try {
              const u = new URL(val);
              return u.protocol === 'http:' || u.protocol === 'https:';
            } catch {
              return false;
            }
          },
          { message: 'Only http and https URLs are allowed' },
        ),
    )
    .min(1, 'At least 1 URL is required')
    .max(25, 'Maximum 25 target URLs allowed per job'),
  enqueueEnrichment: z.boolean().optional().default(false),
});

export type CreateScrapeJobDto = z.infer<typeof createScrapeJobSchema>;
