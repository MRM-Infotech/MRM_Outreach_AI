import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IAiProvider, AiAnalysisInput, AiAnalysisOutput } from './ai-provider.interface';

@Injectable()
export class GeminiProvider implements IAiProvider {
  private readonly logger = new Logger(GeminiProvider.name);
  private readonly apiKey: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('GEMINI_API_KEY', '');
  }

  async analyzeLead(input: AiAnalysisInput): Promise<AiAnalysisOutput> {
    this.logger.log(`Analyzing lead "${input.businessName}" via Gemini abstraction`);
    // Deterministic fallback / low-cost stub ready for live Gemini API calls
    return {
      businessSummary: `${input.businessName} operating in ${input.businessCategory || 'general'} sector.`,
      identifiedProblems: ['Potential digital outreach and automation improvements needed'],
      suggestedServices: ['Custom Web Development', 'AI Automation', 'SEO Optimization'],
      recommendedApproach: 'Value-first cold email introducing MRM InfoTech customized solutions',
      confidenceScore: 0.85,
      priority: 'MEDIUM',
      inputTokens: 120,
      outputTokens: 80,
      estimatedCost: 0.0001,
    };
  }

  async generateDraftEmail(params: {
    businessName: string;
    contactName?: string;
    analysis: AiAnalysisOutput;
    templateBody?: string;
  }): Promise<{ subject: string; body: string; inputTokens: number; outputTokens: number }> {
    const greeting = params.contactName ? `Hi ${params.contactName},` : `Hi ${params.businessName} Team,`;
    return {
      subject: `Quick question regarding ${params.businessName}`,
      body: `${greeting}\n\nI noticed your business and wanted to share how MRM InfoTech can assist with ${params.analysis.suggestedServices.join(', ')}.\n\nBest regards,\nMRM Team`,
      inputTokens: 150,
      outputTokens: 90,
    };
  }
}
