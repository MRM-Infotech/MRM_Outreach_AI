export interface AiAnalysisInput {
  businessName: string;
  website?: string;
  description?: string;
  businessCategory?: string;
  websiteAuditSummary?: string;
}

export interface AiAnalysisOutput {
  businessSummary: string;
  identifiedProblems: string[];
  suggestedServices: string[];
  recommendedApproach: string;
  confidenceScore: number;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  inputTokens: number;
  outputTokens: number;
  estimatedCost: number;
  rawResponse?: Record<string, any>;
}

export interface IAiProvider {
  analyzeLead(input: AiAnalysisInput): Promise<AiAnalysisOutput>;
  generateDraftEmail(params: {
    businessName: string;
    contactName?: string;
    analysis: AiAnalysisOutput;
    templateBody?: string;
  }): Promise<{ subject: string; body: string; inputTokens: number; outputTokens: number }>;
}
