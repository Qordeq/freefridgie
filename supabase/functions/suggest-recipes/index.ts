import { type Attempt, BusyError, firstSuccess, statusOf } from '../_shared/attempts.ts';
import { consumeQuota, refundQuota, requireUser } from '../_shared/auth.ts';
import { recipesModels, recipesRequest } from '../_shared/gemini.ts';
import { groqConfigured, groqRecipes } from '../_shared/groq.ts';
import { HttpError, json, serve } from '../_shared/http.ts';
import { InputError, parseRecipesInput, recipesPrompt, validateRecipes } from '../_shared/recipes.ts';

/** Застосунок чекає 45 с: усі спроби мають вкластися раніше. */
const BUDGET_MS = 38_000;
/** Зазвичай відповідь приходить за 2–7 с; довше — модель зависла, пробуємо іншу. */
const ATTEMPT_MS = 9_000;

/** Основна модель → запасна → Groq (якщо є ключ) → ще раз обидві з паузою. */
function attemptsFor(prompt: string): Attempt<unknown[]>[] {
  const { main, backup } = recipesModels();
  const gemini = (model: string, delayMs = 0): Attempt<unknown[]> => ({
    provider: model,
    delayMs,
    run: (timeoutMs) => recipesRequest(prompt, model, timeoutMs),
  });
  const groq: Attempt<unknown[]> = { provider: 'groq', run: (timeoutMs) => groqRecipes(prompt, timeoutMs) };
  return [
    gemini(main),
    gemini(backup),
    ...(groqConfigured() ? [groq] : []),
    gemini(main, 1_500),
    gemini(backup, 2_500),
  ];
}

/** suggest-recipes (SPEC §8.5): ліміт → ШІ з повторами → validateRecipes. Збій ШІ не забирає спробу. */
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

  try {
    const { provider, value: raw } = await firstSuccess(attemptsFor(recipesPrompt(input)), {
      budgetMs: BUDGET_MS,
      attemptMs: ATTEMPT_MS,
      onFail: (name, e) =>
        console.warn(
          JSON.stringify({
            level: 'warn',
            message: 'recipes attempt',
            provider: name,
            status: statusOf(e),
            error: String(e).slice(0, 200),
          }),
        ),
    });
    const recipes = validateRecipes(raw, input.products, input.maxMissing);
    console.log(
      JSON.stringify({ level: 'info', message: 'recipes', provider, raw: raw.length, valid: recipes.length }),
    );
    return json({ recipes });
  } catch (e) {
    await refundQuota(userId, 'recipes');
    if (e instanceof BusyError) throw new HttpError(503, 'busy');
    throw e;
  }
});
