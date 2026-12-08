import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IAiProvider, AiAnalysisInput, AiAnalysisOutput } from './ai-provider.interface';

@Injectable()
export class GeminiProvider implements IAiProvider {
  private readonly logger = new Logger(GeminiProvider.name);

  constructor(private readonly configService: ConfigService) {}

  getApiKey(): string {
    return (
      process.env.GEMINI_API_KEY?.trim() ||
      this.configService.get<string>('GEMINI_API_KEY', '').trim()
    );
  }

  async generateTextSafely(prompt: string): Promise<string | null> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      this.logger.warn('GEMINI_API_KEY is not configured; using deterministic fallback.');
      return null;
    }

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3 },
          }),
        },
      );
      if (res.status === 429) {
        this.logger.warn('Gemini API rate limit (429) reached; falling back gracefully.');
        return null;
      }
      if (!res.ok) {
        this.logger.warn(`Gemini API returned HTTP ${res.status}; falling back gracefully.`);
        return null;
      }
      const data = (await res.json().catch(() => null)) as any;
      return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
    } catch (err) {
      this.logger.warn(
        `Gemini API request failed (${err instanceof Error ? err.message : 'unknown'}); falling back gracefully.`,
      );
      return null;
    }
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
