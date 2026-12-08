import type { MeasuredAuditOutput } from '../../modules/website-audit/real-auditor.util';

export interface InlineEmailInput {
  businessName: string;
  businessCategory?: string | null;
  location?: string | null;
  website?: string | null;
  auditSummary?: string | null;
  aiPromptGuide?: string | null;
  tone?: string | null;
}

export async function generateInlineOutreachEmail(
  input: InlineEmailInput,
): Promise<{ subject: string; body: string; provider: string; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const category = input.businessCategory || 'local business';
  const city = input.location || 'your area';
  const finding =
    input.auditSummary ||
    (input.website
      ? `we noticed a few speed and mobile conversion opportunities on ${input.website}`
      : 'we noticed your business does not currently have a dedicated conversion website');

  if (apiKey) {
    try {
      const prompt = `Write a concise, personalized, non-spammy B2B outreach email for:
Business: ${input.businessName} (${category} in ${city})
Website: ${input.website || 'None'}
Audit Finding: ${finding}
Tone: ${input.tone || 'consultative'}
Extra Guide: ${input.aiPromptGuide || 'Offer a quick 10-minute walkthrough of fixes.'}

Return ONLY valid JSON: { "subject": "...", "body": "..." }`;

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4 },
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        const text: string =
          data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('\n') ?? '';
        const match = text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          if (parsed?.subject && parsed?.body) {
            return {
              subject: String(parsed.subject).slice(0, 180),
              body: String(parsed.body),
              provider: 'gemini',
              model: 'gemini-2.5-flash',
            };
          }
        }
      }
    } catch {
      // Fall back to deterministic evidence-backed template
    }
  }

  return {
    subject: `Quick idea for ${input.businessName}'s online presence`,
    body: `Hi ${input.businessName} team,\n\nI was reviewing ${category} businesses in ${city} and ${finding}.\n\nIf you're open to it, I can share a short 3-point checklist tailored to ${input.businessName} that helps capture more local inquiries without ad spend.\n\nBest regards,\nMRM Outreach Team`,
    provider: 'local_template',
    model: 'evidence-template-v1',
  };
}

export function buildDeterministicAnalysis(
  businessName: string,
  audit: MeasuredAuditOutput,
) {
  const gapCount = audit.evidence.detectedIssues.length;
  const priorityScore =
    audit.websiteClass === 'NO_WEBSITE'
      ? 92
      : audit.websiteClass === 'BROKEN'
        ? 88
        : Math.min(95, Math.max(35, 40 + gapCount * 12 + (audit.hasHttps ? 0 : 12)));

  const priorityTier =
    priorityScore >= 80 ? 'HIGH' : priorityScore >= 55 ? 'MEDIUM' : 'LOW';

  const recommendedService =
    audit.websiteClass === 'NO_WEBSITE' || audit.websiteClass === 'SOCIAL_ONLY'
      ? 'Website Development & Local SEO Launch'
      : audit.websiteClass === 'BROKEN' || !audit.hasHttps
        ? 'Website Rebuild & SSL Security Upgrade'
        : !audit.mobileFriendly
          ? 'Mobile-First Redesign & Conversion Optimization'
          : 'Technical SEO & Booking Funnel Optimization';

  return {
    priorityScore,
    priorityTier,
    recommendedService,
    reasoningSummary: `${businessName}: ${audit.summary} (${gapCount} measured gap(s)).`,
    estimatedCost: 0,
    inputTokens: 0,
    outputTokens: 0,
  };
}
