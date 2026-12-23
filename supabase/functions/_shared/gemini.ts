import { GoogleGenAI, Type } from 'npm:@google/genai@3.7.0';

import { photoPrompt, webPrompt } from './prompts.ts';
import { parseWebAnswer, type NameHit, type PhotoData } from './scan.ts';

let client: GoogleGenAI | null = null;

/** Ключ лише з секретів Supabase (SPEC §8.3). */
function ai(): GoogleGenAI {
  if (!client) {
    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) throw new Error('GEMINI_API_KEY is not set');
    client = new GoogleGenAI({ apiKey });
  }
  return client;
}

/** Основна й запасна моделі розпізнавання. */
export const scanModels = () => ({
  main: Deno.env.get('GEMINI_SCAN_MODEL') ?? 'gemini-3.5-flash-lite',
  backup: Deno.env.get('GEMINI_SCAN_BACKUP_MODEL') ?? 'gemini-3.1-flash-lite',
});

/** Пошук назви йде паралельно з фото й не має затримувати відповідь. */
const WEB_TIMEOUT_MS = 20_000;

/** Запит A: фото → дата придатності (+ назва, категорія, цифри штрихкоду). */
export async function photoRequest(
  imageBase64: string,
  needName: boolean,
  todayIso: string,
  model: string,
  timeoutMs: number,
): Promise<PhotoData> {
  const res = await ai().models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: imageBase64 } },
          { text: photoPrompt(todayIso, needName) },
        ],
      },
    ],
    config: {
      abortSignal: AbortSignal.timeout(timeoutMs),
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          expiresOn: { type: Type.STRING, nullable: true },
          expiryRawText: { type: Type.STRING, nullable: true },
          expiryKind: { type: Type.STRING, nullable: true, enum: ['printed', 'calculated', 'month_only'] },
          confidence: { type: Type.NUMBER },
          name: { type: Type.STRING, nullable: true },
          category: { type: Type.STRING, nullable: true },
          barcodeDigits: { type: Type.STRING, nullable: true },
          packaged: { type: Type.BOOLEAN, nullable: true },
          shelfLifeDays: { type: Type.NUMBER, nullable: true },
          quantity: { type: Type.NUMBER, nullable: true },
        },
        required: ['expiresOn', 'confidence'],
      },
      temperature: 0,
    },
  });
  try {
    return JSON.parse(res.text ?? '{}') as PhotoData;
  } catch {
    return {};
  }
}

/** Запит B: Gemini + Google Search за штрихкодом. Назві віримо лише з джерелами. */
export async function webRequest(barcode: string): Promise<NameHit | null> {
  const res = await ai().models.generateContent({
    model: scanModels().main,
    contents: webPrompt(barcode),
    config: {
      abortSignal: AbortSignal.timeout(WEB_TIMEOUT_MS),
      tools: [{ googleSearch: {} }],
      temperature: 0,
    },
  });
  const sources = res.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  if (sources.length === 0) return null;
  const parsed = parseWebAnswer(res.text);
  return parsed?.name ? { name: parsed.name, category: parsed.category } : null;
}

/** Основна й запасна моделі рецептів: перевантаження й ліміти в кожної свої. */
export const recipesModels = () => ({
  main: Deno.env.get('GEMINI_RECIPES_MODEL') ?? 'gemini-3.5-flash-lite',
  backup: Deno.env.get('GEMINI_RECIPES_BACKUP_MODEL') ?? 'gemini-3.1-flash-lite',
});

/** Рецепти (SPEC §8.5): JSON-схема відповіді. Повертає сирий масив — перевіряє validateRecipes. */
export async function recipesRequest(prompt: string, model: string, timeoutMs: number): Promise<unknown[]> {
  const res = await ai().models.generateContent({
    model,
    contents: prompt,
    config: {
      abortSignal: AbortSignal.timeout(timeoutMs),
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          recipes: {
            type: Type.ARRAY,
            minItems: '3',
            maxItems: '4',
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                usesProductIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                usesPantry: { type: Type.ARRAY, items: { type: Type.STRING } },
                missing: { type: Type.ARRAY, items: { type: Type.STRING } },
                timeMinutes: { type: Type.NUMBER },
                servings: { type: Type.NUMBER },
                steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                meal: { type: Type.STRING, enum: ['breakfast', 'lunch', 'dinner'] },
                vegetarian: { type: Type.BOOLEAN },
              },
              required: [
                'title',
                'usesProductIds',
                'usesPantry',
                'missing',
                'timeMinutes',
                'servings',
                'steps',
                'meal',
                'vegetarian',
              ],
            },
          },
        },
        required: ['recipes'],
      },
      temperature: 0.4,
    },
  });
  try {
    const data = JSON.parse(res.text ?? '{}') as { recipes?: unknown };
    return Array.isArray(data.recipes) ? data.recipes : [];
  } catch {
    return [];
  }
}
