// ──────────────── Lead ────────────────

export type LeadStatus =
  | "new"
  | "contacted"
  | "replied"
  | "qualified"
  | "unsubscribed"
  | "bounced";

export interface Lead {
  id: string;
  businessName: string;
  contactName?: string;
  email: string;
  phone?: string;
  website?: string;
  address?: string;
  industry?: string;
  source: string; // e.g. "google_maps", "csv_import", "manual"
  status: LeadStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ──────────────── Campaign ────────────────

export type CampaignStatus = "draft" | "active" | "paused" | "completed";

export interface Campaign {
  id: string;
  name: string;
  subject: string;
  body: string;
  status: CampaignStatus;
  scheduledAt?: string;
  sentCount: number;
  openCount: number;
  replyCount: number;
  bounceCount: number;
  createdAt: string;
  updatedAt: string;
}

// ──────────────── Email Template ────────────────

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  variables: string[]; // e.g. ["{{businessName}}", "{{contactName}}"]
  createdAt: string;
  updatedAt: string;
}

// ──────────────── DTOs ────────────────

export interface CreateLeadDto {
  businessName: string;
  contactName?: string;
  email: string;
  phone?: string;
  website?: string;
  address?: string;
  industry?: string;
  source: string;
  notes?: string;
}

export interface ScrapeRequest {
  query: string;       // e.g. "restaurants in New York"
  location?: string;
  maxResults?: number;
}

export interface ScrapeResult {
  businessName: string;
  email?: string;
  phone?: string;
  website?: string;
  address?: string;
  rating?: number;
}

export interface AiWriteRequest {
  lead: Pick<Lead, "businessName" | "contactName" | "industry" | "website">;
  templateId?: string;
  tone?: "professional" | "casual" | "friendly";
}

export interface AiWriteResult {
  subject: string;
  body: string;
}

// ──────────────── Constants ────────────────

export const API_ROUTES = {
  LEADS: "/api/leads",
  CAMPAIGNS: "/api/campaigns",
  TEMPLATES: "/api/templates",
  SCRAPER: "/api/scraper",
  AI_WRITER: "/api/ai-writer",
  AUTH: "/api/auth",
} as const;

export const PAGINATION_DEFAULT = {
  PAGE: 1,
  LIMIT: 25,
} as const;
