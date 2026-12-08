export interface GeminiGenerateOptions {
  apiKey: string;
  prompt: string;
  useGoogleSearch?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
  preferredModel?: string;
}

export interface GeminiGenerateResult {
  ok: boolean;
  status: number;
  model: string;
  text: string;
  errorBody?: string;
}

const DEFAULT_MODEL_CANDIDATES = [
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-2.5-flash-lite',
];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function resolveGeminiModelCandidates(preferredModel?: string): string[] {
  const configured =
    preferredModel?.trim() ||
    process.env.GEMINI_MODEL?.trim() ||
    process.env.LLM_MODEL?.trim();

  return Array.from(
    new Set(
      [configured, ...DEFAULT_MODEL_CANDIDATES].filter(
        (m): m is string => Boolean(m && m.length > 0),
      ),
    ),
  );
}

/**
 * Calls Gemini generateContent with exponential backoff retry on HTTP 429 (max 2 retries)
 * and automatic model fallback when a model returns 404 or 429.
 */
export async function callGeminiGenerateContent(
  opts: GeminiGenerateOptions,
): Promise<GeminiGenerateResult> {
  const models = resolveGeminiModelCandidates(opts.preferredModel);
  let lastStatus = 500;
  let lastError = 'Gemini request failed';
  let lastModel = models[0];

  for (const model of models) {
    lastModel = model;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent?key=${encodeURIComponent(opts.apiKey)}`;

    const body: Record<string, unknown> = {
      contents: [{ parts: [{ text: opts.prompt }] }],
      generationConfig: {
        temperature: opts.temperature ?? 0.2,
        ...(opts.maxOutputTokens ? { maxOutputTokens: opts.maxOutputTokens } : {}),
        ...(!opts.useGoogleSearch ? { responseMimeType: 'application/json' } : {}),
      },
    };
    if (opts.useGoogleSearch) {
      body.tools = [{ google_search: {} }];
    }

    const maxRetries = 2;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      let res: Response;
      try {
        res = await fetch(endpoint, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      } finally {
        clearTimeout(timer);
      }

      if (res.ok) {
        const payload = (await res.json().catch(() => null)) as any;
        const rawText: string =
          payload?.candidates?.[0]?.content?.parts
            ?.map((p: any) => p.text ?? '')
            .join('\n')
            .trim() ?? '';
        const text = rawText
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/```$/i, '')
          .trim();
        return { ok: true, status: res.status, model, text };
      }

      lastStatus = res.status;
      lastError = await res.text().catch(() => '');

      if (res.status === 429 && attempt < maxRetries) {
        await sleep(600 * Math.pow(2, attempt));
        continue;
      }

      break;
    }

    // Try next candidate model when model is unavailable (404) or rate-limited (429)
    if (lastStatus !== 404 && lastStatus !== 429) {
      break;
    }
  }

  return {
    ok: false,
    status: lastStatus,
    model: lastModel,
    text: '',
    errorBody: lastError,
  };
}
