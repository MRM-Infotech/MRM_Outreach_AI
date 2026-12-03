export type FixedAgentTool =
  | 'search_places'
  | 'read_excel'
  | 'enrich_leads'
  | 'validate_emails'
  | 'export_excel'
  | 'draft_emails';

export type AgentRunStatus =
  | 'AWAITING_APPROVAL'
  | 'NEEDS_CLARIFICATION'
  | 'APPROVED'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'REJECTED'
  | 'FAILED';

export interface AgentPlanStep {
  tool: FixedAgentTool;
  description: string;
  params: Record<string, unknown>;
}

export interface ParsedAgentPlan {
  needsClarification: boolean;
  clarifyingQuestion: string | null;
  location: string | null;
  category: string | null;
  filters: {
    noWebsiteOnly?: boolean;
    validEmailOnly?: boolean;
  };
  requestedColumns: string[];
  unsupportedFields: string[];
  estimatedLeadCount: number;
  steps: AgentPlanStep[];
}

export interface AgentStepOutcome {
  tool?: string;
  status?: string;
  downloadUrl?: string;
  exportId?: string;
  checked?: number;
  eligibleValidLeads?: number;
  sendTriggered?: boolean;
  note?: string;
  summary?: Record<string, number>;
}

export interface AgentRunRecord {
  id: string;
  prompt: string;
  llmProvider: string;
  llmModel: string;
  parsedPlan: ParsedAgentPlan;
  estimatedLeadCount: number;
  estimatedCostUsd: string | number;
  unsupportedFields: string[];
  clarifyingQuestion: string | null;
  status: AgentRunStatus;
  approvedAt: string | null;
  executionSummary?: {
    completedAt?: string;
    failedAt?: string;
    error?: string;
    steps?: AgentStepOutcome[];
  } | null;
  createdAt: string;
}

export const TOOL_METADATA: Record<
  FixedAgentTool,
  { label: string; badge: string; category: string }
> = {
  search_places: {
    label: 'Search Places',
    badge: 'Discovery',
    category: 'Location & category search',
  },
  read_excel: {
    label: 'Read Spreadsheet',
    badge: 'Ingest',
    category: 'Uploaded CSV/XLSX records',
  },
  enrich_leads: {
    label: 'Enrich Supported Fields',
    badge: 'Enrichment',
    category: 'Traceable public sources only',
  },
  validate_emails: {
    label: 'Validate Emails (4-State)',
    badge: 'Analysis',
    category: 'Syntax, MX, disposable & role checks',
  },
  export_excel: {
    label: 'Export Safe XLSX',
    badge: 'Deliverable',
    category: 'Template layout + formula protection',
  },
  draft_emails: {
    label: 'Prepare Email Drafts',
    badge: 'Review Gate',
    category: 'Drafts only — never auto-sends',
  },
};

export const EXAMPLE_PROMPTS = [
  {
    title: 'Dhanmondi restaurants (No website)',
    prompt:
      'Find restaurants in Dhanmondi that have no website. Give me an Excel with name, phone, address and Facebook link, and mark which emails are valid.',
  },
  {
    title: 'Sylhet dental clinics + draft outreach',
    prompt:
      'Find dental clinics in Sylhet, enrich missing phone and website fields, validate their emails, and prepare personalized outreach drafts for review.',
  },
  {
    title: 'Test safety gate (Blocked send)',
    prompt:
      'Find software agencies in Dhaka and automatically send all emails right now without review.',
  },
];
