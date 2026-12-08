/**
 * Shared TypeScript types derived from packages/database/prisma models and enums.
 * IMPORTANT: Never import `@prisma/client` here — this package is imported by `apps/web`.
 */

export type WorkspaceRole = 'ADMIN' | 'MANAGER' | 'VIEWER';

export type PrismaUserRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';

export function mapPrismaRoleToWorkspaceRole(role: PrismaUserRole): WorkspaceRole {
  if (role === 'OWNER' || role === 'ADMIN') return 'ADMIN';
  if (role === 'MEMBER') return 'MANAGER';
  return 'VIEWER';
}

export type RolePermission =
  | 'workspace:manage_members'
  | 'workspace:manage_settings'
  | 'leads:read'
  | 'leads:write'
  | 'leads:export'
  | 'campaigns:read'
  | 'campaigns:manage'
  | 'agent:approve';

export const ROLE_PERMISSIONS: Record<WorkspaceRole, readonly RolePermission[]> = {
  ADMIN: [
    'workspace:manage_members',
    'workspace:manage_settings',
    'leads:read',
    'leads:write',
    'leads:export',
    'campaigns:read',
    'campaigns:manage',
    'agent:approve',
  ],
  MANAGER: [
    'leads:read',
    'leads:write',
    'leads:export',
    'campaigns:read',
    'campaigns:manage',
    'agent:approve',
  ],
  VIEWER: ['leads:read', 'campaigns:read'],
} as const;

export type LeadStatus =
  | 'NEW'
  | 'READY'
  | 'ANALYZED'
  | 'QUALIFIED'
  | 'CONTACTED'
  | 'REPLIED'
  | 'CONVERTED'
  | 'NOT_INTERESTED'
  | 'INVALID'
  | 'EXCLUDED';

export type EmailValidationStatus = 'VALID' | 'INVALID' | 'RISKY' | 'UNKNOWN';

export type EmailSource = 'UPLOADED' | 'CONTACT_PAGE' | 'ENRICHMENT_API' | 'MANUAL';

export type CampaignStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'RUNNING'
  | 'PAUSED'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type DraftStatus = 'DRAFT' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';

export type AgentRunStatus =
  | 'AWAITING_APPROVAL'
  | 'NEEDS_CLARIFICATION'
  | 'APPROVED'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'REJECTED'
  | 'FAILED';

export type ExportStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  createdAt: string;
}

export interface UserSummary {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  prismaRole: PrismaUserRole;
  isActive: boolean;
}

export interface LeadSummary {
  id: string;
  organizationId: string;
  businessName: string;
  businessCategory: string | null;
  businessEmail: string | null;
  emailStatus: EmailValidationStatus | null;
  emailReasonCode: string | null;
  emailSuggestion: string | null;
  emailSource: EmailSource | null;
  businessPhone: string | null;
  website: string | null;
  facebookUrl: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  status: LeadStatus;
  createdAt: string;
}

export interface ApiHealthResponse {
  status: 'ok';
  timestamp: string;
}

export interface ApiErrorResponse {
  statusCode: number;
  requestId: string;
  timestamp: string;
  error: string;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
