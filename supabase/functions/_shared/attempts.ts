/** Повторні спроби до ШІ: чиста логіка без Deno й мережі. */

export type Attempt<T> = {
  provider: string;
  /** Пауза перед спробою, мс. */
  delayMs?: number;
  run: (timeoutMs: number) => Promise<T>;
};

/** Усі спроби невдалі через тимчасові збої: клієнт побачить «ШІ перевантажений». */
export class BusyError extends Error {}

/** HTTP-статус помилки Gemini SDK (ApiError) або Groq; null — мережа чи тайм-аут. */
export function statusOf(e: unknown): number | null {
  const s = (e as { status?: unknown } | null)?.status;
  return typeof s === 'number' ? s : null;
}

/** Чи є сенс пробувати далі: мережа, 404 (модель вимкнено), 429 (ліміт), 5xx (перевантаження). */
export function isTemporary(e: unknown): boolean {
  const status = statusOf(e);
  return status === null || status === 404 || status === 429 || status >= 500;
}

type Options = {
  /** Скільки часу є на всі спроби разом. */
  budgetMs: number;
  /** Найбільше часу на одну спробу. */
  attemptMs: number;
  onFail?: (provider: string, error: unknown) => void;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
};

/** Менше за це на спробу не лишаємо: відповідь усе одно не встигне. */
const MIN_ATTEMPT_MS = 3_000;

/** Перша вдала спроба. Постійна помилка (400, 401…) зупиняє одразу. */
export async function firstSuccess<T>(
  attempts: readonly Attempt<T>[],
  {
    budgetMs,
    attemptMs,
    onFail,
    sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    now = Date.now,
  }: Options,
): Promise<{ provider: string; value: T }> {
  const deadline = now() + budgetMs;
  for (const { provider, delayMs = 0, run } of attempts) {
    if (deadline - now() - delayMs < MIN_ATTEMPT_MS) break;
    if (delayMs > 0) await sleep(delayMs);
    try {
      return { provider, value: await run(Math.min(attemptMs, deadline - now())) };
    } catch (e) {
      onFail?.(provider, e);
      if (!isTemporary(e)) throw e;
    }
  }
  throw new BusyError('all attempts failed');
}
