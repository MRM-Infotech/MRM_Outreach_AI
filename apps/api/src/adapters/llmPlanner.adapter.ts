import { LlmPlannerAdapter } from '../modules/ai-writer/prompt-agent.service';

const LLM_TIMEOUT_MS = 15000;

interface GeminiCandidateResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

export class GeminiPlannerAdapter implements LlmPlannerAdapter {
  public readonly provider = 'gemini';
  public readonly model: string;
  private readonly apiKey: string;

  constructor(config?: { apiKey?: string; model?: string }) {
    this.apiKey = config?.apiKey ?? process.env.GEMINI_API_KEY ?? '';
    this.model = config?.model ?? process.env.LLM_MODEL ?? 'gemini-3-flash-preview';
  }

  async parsePromptToJson(
    systemPrompt: string,
    untrustedUserPrompt: string,
  ): Promise<unknown> {
    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY is not configured on the server');
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model,
    )}:generateContent`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

    try {
      // Keep system instructions strictly separated from untrusted user text
      const response = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `UNTRUSTED_USER_REQUEST:\n"""\n${untrustedUserPrompt}\n"""`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 1024,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`LLM provider returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as GeminiCandidateResponse;
      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error('LLM provider returned an empty plan response');
      }

      return JSON.parse(stripJsonCodeFences(rawText));
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('LLM planner request timed out');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}

export function createConfiguredLlmPlanner(): LlmPlannerAdapter {
  const provider = (process.env.LLM_PROVIDER ?? 'gemini').toLowerCase();

  switch (provider) {
    case 'gemini':
    default:
      return new GeminiPlannerAdapter({
        apiKey: process.env.GEMINI_API_KEY,
        model: process.env.LLM_MODEL ?? 'gemini-3-flash-preview',
      });
  }
}
