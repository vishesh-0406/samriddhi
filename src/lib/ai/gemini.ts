import { GoogleGenAI } from "@google/genai";

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your-gemini-api-key") {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

// Primary: fastest low-latency Flash-Lite model; Fallback: standard Flash on 5xx/429
export const GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-3.5-flash"] as const;

type GenerateParams = Parameters<GoogleGenAI["models"]["generateContent"]>[0];

export async function generateWithFallback(
  ai: GoogleGenAI,
  params: Omit<GenerateParams, "model">
) {
  let lastError: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      return await ai.models.generateContent({
        ...params,
        model,
      });
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      // Do not waste latency retrying client errors like 400/401/403
      if (status && status >= 400 && status < 500 && status !== 404 && status !== 429) {
        throw err;
      }
    }
  }
  throw lastError;
}
