/**
 * Mirrors Prisma models: User, Organization, Membership
 * (packages/database/prisma/models/{user,organization,membership}.prisma, common-enums.prisma)
 * NEVER import @prisma/client in apps/web.
 */
import { z } from 'zod';

export const workspaceRoleSchema = z.enum(['ADMIN', 'MANAGER', 'VIEWER']);
export type WorkspaceRole = z.infer<typeof workspaceRoleSchema>;

export const prismaUserRoleSchema = z.enum(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']);
export type PrismaUserRole = z.infer<typeof prismaUserRoleSchema>;

export const permissionSchema = z.enum([
  'dashboard:read',
  'leads:read',
  'leads:write',
  'leads:delete',
  'leads:email_unmasked',
  'imports:manage',
  'templates:manage',
  'search:run',
  'exports:manage',
  'audits:read',
  'audits:run',
  'drafts:read',
  'drafts:review',
  'campaigns:read',
  'campaigns:manage',
  'agent:read',
  'agent:run',
  'sending:manage',
  'suppressions:manage',
  'usage:read',
  'admin:users',
  'admin:audit_logs',
  'admin:api_keys',
  'admin:jobs',
  'workspace:settings',
]);
export type Permission = z.infer<typeof permissionSchema>;

export const DEFAULT_ROLE_PERMISSIONS: Record<WorkspaceRole, readonly Permission[]> = {
  ADMIN: permissionSchema.options,
  MANAGER: [
    'dashboard:read',
    'leads:read',
    'leads:write',
    'leads:email_unmasked',
    'imports:manage',
    'templates:manage',
    'search:run',
    'exports:manage',
    'audits:read',
    'audits:run',
    'drafts:read',
    'drafts:review',
    'campaigns:read',
    'campaigns:manage',
    'agent:read',
    'agent:run',
  ],
  VIEWER: [
    'dashboard:read',
    'leads:read',
    'audits:read',
    'drafts:read',
    'campaigns:read',
    'agent:read',
  ],
};

export function mapPrismaRole(role?: string | null): WorkspaceRole {
  if (role === 'OWNER' || role === 'ADMIN') return 'ADMIN';
  if (role === 'MEMBER' || role === 'MANAGER') return 'MANAGER';
  return 'VIEWER';
}

export const organizationSchema = z.object({
  id: z.string(),
  name: z.string().default('Workspace'),
  slug: z.string().nullable().optional().default(null),
  isActive: z.boolean().optional().default(true),
});
export type OrganizationContract = z.infer<typeof organizationSchema>;

export const membershipSchema = z.object({
  id: z.string(),
  role: z.string().default('VIEWER'),
  organizationId: z.string(),
  organizationName: z.string().nullable().optional().default(null),
});

export const sessionUserSchema = z.object({
  id: z.string(),
  name: z.string().nullable().optional().default('User'),
  email: z.string().email(),
  workspaceRole: workspaceRoleSchema.optional(),
  permissions: z.array(permissionSchema).optional(),
  organization: organizationSchema.nullable().optional().default(null),
  memberships: z.array(membershipSchema).optional().default([]),
});
export type SessionUser = z.infer<typeof sessionUserSchema>;

export const authSessionResponseSchema = z.object({
  user: z.object({
    id: z.string(),
    name: z.string().nullable().optional().default('User'),
    email: z.string().email(),
  }),
  organization: organizationSchema.nullable().optional().default(null),
  workspaceRole: workspaceRoleSchema.optional(),
  permissions: z.array(permissionSchema).optional(),
  // NOTE: Backend currently returns accessToken in body (GAP-SEC-01).
  // Frontend intentionally ignores it and relies on HttpOnly cookie sessions.
});
export type AuthSessionResponse = z.infer<typeof authSessionResponseSchema>;

export const workspaceMemberSchema = z.object({
  id: z.string(),
  userId: z.string().optional(),
  name: z.string().nullable().optional().default('Team Member'),
  email: z.string(),
  role: z.string().default('VIEWER'),
  isActive: z.boolean().optional().default(true),
  status: z.enum(['ACTIVE', 'INVITED', 'DEACTIVATED']).optional().default('ACTIVE'),
  createdAt: z.string().nullable().optional().default(null),
});
export type WorkspaceMember = z.infer<typeof workspaceMemberSchema>;

export const workspaceMembersResponseSchema = z.object({
  users: z.array(workspaceMemberSchema).default([]),
});

export const loginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid work email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export const registerFormSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Enter a valid work email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
  organizationName: z.string().trim().max(120).optional().default(''),
});

export const forgotPasswordFormSchema = z.object({
  email: z.string().trim().email('Enter a valid work email address.'),
});

export const resetPasswordFormSchema = z
  .object({
    token: z.string().trim().min(8, 'Reset token is required.'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
    confirmPassword: z.string().min(8, 'Confirm your new password.'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(6, 'Enter your current password.'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
    confirmPassword: z.string().min(8, 'Confirm your new password.'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const inviteUserFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  role: workspaceRoleSchema.default('MANAGER'),
});
