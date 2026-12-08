import { z } from 'zod';

export const workspaceRoleSchema = z.enum(['ADMIN', 'MANAGER', 'VIEWER']);

export const leadStatusSchema = z.enum([
  'NEW',
  'READY',
  'ANALYZED',
  'QUALIFIED',
  'CONTACTED',
  'REPLIED',
  'CONVERTED',
  'NOT_INTERESTED',
  'INVALID',
  'EXCLUDED',
]);

export const emailValidationStatusSchema = z.enum([
  'VALID',
  'INVALID',
  'RISKY',
  'UNKNOWN',
]);

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  timestamp: z.string(),
});

/**
 * Shared Zod schema proving the reusable accessible form pattern in Step 1.
 * No business mutations yet — validates workspace baseline check input.
 */
export const workspaceIntakeFormSchema = z.object({
  workspaceName: z
    .string()
    .trim()
    .min(2, 'Workspace name must be at least 2 characters.')
    .max(80, 'Workspace name must be 80 characters or fewer.'),
  contactEmail: z
    .string()
    .trim()
    .email('Enter a valid work email address.')
    .max(254, 'Email address is too long.'),
  targetCity: z
    .string()
    .trim()
    .min(2, 'Enter a target city or area (at least 2 characters).')
    .max(100, 'Target area must be 100 characters or fewer.'),
  rolePreview: workspaceRoleSchema.default('ADMIN'),
});

export type WorkspaceIntakeFormValues = z.infer<typeof workspaceIntakeFormSchema>;
