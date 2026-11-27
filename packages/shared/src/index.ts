// Re-export all Prisma client types for database parity
export * from "@prisma/client";

// ──────────────── Import & Normalization Types ────────────────

export interface ImportLeadRecord {
  businessName: string;
  contactName?: string;
  email?: string;
  phone?: string;
  website?: string;
  category?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  notes?: string;
  customData?: Record<string, any>;
}

export interface NormalizedLead {
  businessName: string;
  normalizedBusinessName: string;
  website?: string;
  normalizedDomain?: string;
  businessEmail?: string;
  normalizedEmail?: string;
  businessPhone?: string;
  sourceReference?: string;
}

// ──────────────── Duplicate Detection Result ────────────────

export type DuplicateMatchReason =
  | "NORMALIZED_DOMAIN"
  | "EXACT_EMAIL"
  | "SOURCE_REFERENCE"
  | "NORMALIZED_BUSINESS_NAME";

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  matchReason?: DuplicateMatchReason;
  existingLeadId?: string;
}

// ──────────────── AI Provider Contracts ────────────────

export interface LeadAnalysisRequest {
  leadId: string;
  organizationId: string;
  forceReanalyze?: boolean;
}

export interface GenerateDraftRequest {
  leadId: string;
  organizationId: string;
  templateId?: string;
  contactId?: string;
}

// ──────────────── Suppression & Email Delivery ────────────────

export interface SuppressionCheckResult {
  isSuppressed: boolean;
  reason?: string;
  suppressedAt?: Date;
}

// ──────────────── API Pagination & Response ────────────────

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
