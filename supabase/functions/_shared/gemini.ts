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

const scanModel = () => Deno.env.get('GEMINI_SCAN_MODEL') ?? 'gemini-2.5-flash';

/** Запит A: фото → дата придатності (+ назва, категорія, цифри штрихкоду). */
export async function photoRequest(
  imageBase64: string,
  needName: boolean,
  todayIso: string,
): Promise<PhotoData> {
  const res = await ai().models.generateContent({
    model: scanModel(),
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
    model: scanModel(),
    contents: webPrompt(barcode),
    config: { tools: [{ googleSearch: {} }], temperature: 0 },
  });
  const sources = res.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  if (sources.length === 0) return null;
  const parsed = parseWebAnswer(res.text);
  return parsed?.name ? { name: parsed.name, category: parsed.category } : null;
}
