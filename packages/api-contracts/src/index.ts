// ──────────────── Request Contracts ────────────────
export interface ImportLeadsRequest {
  sourceName?: string;
  sourceType: "CSV_IMPORT" | "EXCEL_IMPORT" | "MANUAL" | "API_IMPORT";
  leads: Array<{
    businessName: string;
    contactName?: string;
    email?: string;
    phone?: string;
    website?: string;
    category?: string;
    city?: string;
    state?: string;
    country?: string;
    notes?: string;
    customData?: Record<string, any>;
  }>;
}

export interface QueueAuditJobRequest {
  leadId: string;
  url: string;
  forceFresh?: boolean;
}

export interface QueueAiAnalysisJobRequest {
  leadId: string;
  websiteAuditId?: string;
  forceReanalyze?: boolean;
}

// ──────────────── Response Contracts ────────────────
export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message?: string;
  timestamp: string;
}

export interface ImportLeadsResponse {
  batchId: string;
  totalReceived: number;
  importedCount: number;
  duplicateCount: number;
  invalidCount: number;
}

// ──────────────── Queue Events (Redis Streams) ────────────────
export interface BaseQueueEvent {
  jobId: string;
  organizationId: string;
  createdAt: string;
}

export interface WebsiteAuditJobEvent extends BaseQueueEvent {
  leadId: string;
  url: string;
}

export interface AiAnalysisJobEvent extends BaseQueueEvent {
  leadId: string;
  businessName: string;
  website?: string;
  websiteAuditSummary?: string;
}

export interface JobResultEvent extends BaseQueueEvent {
  jobType: "WEBSITE_AUDIT" | "AI_ANALYSIS" | "DATA_PROCESSING";
  status: "COMPLETED" | "FAILED";
  result?: Record<string, any>;
  error?: string;
  inputTokens?: number;
  outputTokens?: number;
  costEstimate?: number;
}
