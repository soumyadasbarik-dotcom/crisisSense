import { GoogleGenAI } from '@google/genai';
import type { ZodType } from 'zod';

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

export function getGeminiApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key && key.length > 0 ? key : undefined;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}

function getClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedKey = apiKey;
  }
  return cachedClient;
}

export async function callGeminiJson<T>(options: {
  systemInstruction: string;
  userPrompt: string;
  schema: ZodType<T>;
  timeoutMs?: number;
}): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const client = getClient();
  if (!client) {
    return { ok: false, error: 'GEMINI_API_KEY not configured' };
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const timeoutMs = options.timeoutMs ?? 8000;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const callPromise = client.models.generateContent({
      model,
      contents: options.userPrompt,
      config: {
        systemInstruction: options.systemInstruction,
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
    });

    const abortPromise = new Promise<never>((_, reject) => {
      controller.signal.addEventListener('abort', () => {
        reject(new Error(`Gemini request timed out after ${timeoutMs}ms`));
      });
    });

    const response = await Promise.race([callPromise, abortPromise]).finally(() => {
      clearTimeout(timer);
    });

    const rawText = response.text;
    if (!rawText) {
      return { ok: false, error: 'Empty response from Gemini' };
    }

    // Strip accidental markdown code fences if present
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    const parsedJson = JSON.parse(cleaned);
    const validated = options.schema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        ok: false,
        error: `Schema validation failed: ${validated.error.issues[0]?.message ?? 'invalid shape'}`,
      };
    }

    return { ok: true, data: validated.data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown Gemini error';
    return { ok: false, error: msg };
  }
}
