import { consumeQuota, requireUser } from '../_shared/auth.ts';
import { recipesRequest } from '../_shared/gemini.ts';
import { groqConfigured, groqRecipes } from '../_shared/groq.ts';
import { HttpError, json, serve } from '../_shared/http.ts';
import { InputError, parseRecipesInput, recipesPrompt, validateRecipes } from '../_shared/recipes.ts';

/** Статус помилки Gemini SDK (ApiError має status), щоб вирішити, чи пробувати Groq. */
function statusOf(e: unknown): number | null {
  const s = (e as { status?: unknown } | null)?.status;
  return typeof s === 'number' ? s : null;
}

/** suggest-recipes (SPEC §8.5): ліміт → Gemini → (429/5xx) Groq → validateRecipes. */
serve(async (req) => {
  const userId = await requireUser(req);
  let input;
  try {
    input = parseRecipesInput(await req.json().catch(() => null));
  } catch (e) {
    if (e instanceof InputError) throw new HttpError(400, e.message);
    throw e;
  }
  await consumeQuota(userId, 'recipes');
  const prompt = recipesPrompt(input);

  let raw: unknown[];
  let provider = 'gemini';
  try {
    raw = await recipesRequest(prompt);
  } catch (e) {
    const status = statusOf(e);
    const retryable = status === null || status === 429 || status >= 500;
    if (!retryable || !groqConfigured()) throw e;
    provider = 'groq';
    raw = await groqRecipes(prompt);
  }

  const recipes = validateRecipes(raw, input.products, input.maxMissing);
  console.log(
    JSON.stringify({ level: 'info', message: 'recipes', provider, raw: raw.length, valid: recipes.length }),
  );
  return json({ recipes });
});
