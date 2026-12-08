import { UserRole } from '@prisma/client';

export type WorkspaceRole = 'ADMIN' | 'MANAGER' | 'VIEWER';

export const WORKSPACE_ROLE_PERMISSIONS: Record<WorkspaceRole, readonly string[]> = {
  ADMIN: [
    'dashboard:read', 'leads:read', 'leads:write', 'leads:delete', 'leads:email_unmasked',
    'imports:manage', 'templates:manage', 'search:run', 'exports:manage',
    'audits:read', 'audits:run', 'drafts:read', 'drafts:review',
    'campaigns:read', 'campaigns:manage', 'agent:read', 'agent:run',
    'sending:manage', 'suppressions:manage', 'usage:read',
    'admin:users', 'admin:audit_logs', 'admin:api_keys', 'admin:jobs', 'workspace:settings',
  ],
  MANAGER: [
    'dashboard:read', 'leads:read', 'leads:write', 'leads:email_unmasked',
    'imports:manage', 'templates:manage', 'search:run', 'exports:manage',
    'audits:read', 'audits:run', 'drafts:read', 'drafts:review',
    'campaigns:read', 'campaigns:manage', 'agent:read', 'agent:run',
  ],
  VIEWER: [
    'dashboard:read', 'leads:read', 'audits:read', 'drafts:read', 'campaigns:read', 'agent:read',
  ],
};

export function mapUserRoleToWorkspaceRole(role?: UserRole | string | null): WorkspaceRole {
  if (role === UserRole.OWNER || role === UserRole.ADMIN) return 'ADMIN';
  if (role === UserRole.MEMBER) return 'MANAGER';
  return 'VIEWER';
}

export function maskEmailAddress(email?: string | null): string | null {
  if (!email) return null;
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return '***';
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  return `${local[0]}***@${domain}`;
}
