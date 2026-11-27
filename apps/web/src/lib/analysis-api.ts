import apiClient from './api';

export interface WebsiteAuditData {
  id: string;
  url: string;
  status: string;
  performanceScore: number | null;
  seoScore: number | null;
  mobileFriendly: boolean | null;
  summary: string | null;
  evidence: any;
  createdAt: string;
}

export interface AiAnalysisData {
  id: string;
  businessSummary: string | null;
  identifiedProblems: string[] | null;
  suggestedServices: string[] | null;
  recommendedApproach: string | null;
  confidenceScore: number | null;
  priority: string;
  createdAt: string;
  websiteAudit?: WebsiteAuditData | null;
}

export interface LeadWithAnalysis {
  id: string;
  businessName: string;
  businessEmail: string | null;
  website: string | null;
  facebookUrl: string | null;
  businessPhone: string | null;
  businessCategory: string | null;
  location: string | null;
  status: string;
  problem: string | null;
  aiSummary: string | null;
  aiAnalyses: AiAnalysisData[];
  websiteAudits: WebsiteAuditData[];
}

export interface AnalysisOverview {
  metrics: {
    totalLeads: number;
    totalAnalyzed: number;
    totalPending: number;
    avgSeoScore: number;
    highPriorityCount: number;
  };
  leads: LeadWithAnalysis[];
}

export async function getAnalysisOverview(): Promise<AnalysisOverview> {
  const { data } = await apiClient.get<AnalysisOverview>('/ai-analysis');
  return data;
}

export async function runLeadAiAnalysis(
  leadId: string,
  forceFresh: boolean = false
): Promise<{
  analysis: AiAnalysisData;
  audit: WebsiteAuditData | null;
  cached: boolean;
}> {
  const { data } = await apiClient.post(`/ai-analysis/lead/${leadId}`, {
    forceFresh,
  });
  return data;
}

export async function getLeadAudit(leadId: string): Promise<WebsiteAuditData | null> {
  const { data } = await apiClient.get<WebsiteAuditData>(`/website-audit/lead/${leadId}`);
  return data;
}
