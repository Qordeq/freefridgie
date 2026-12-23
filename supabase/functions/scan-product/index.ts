import { type Attempt, BusyError, firstSuccess, statusOf } from '../_shared/attempts.ts';
import { consumeQuota, refundQuota, requireUser } from '../_shared/auth.ts';
import { photoRequest, scanModels, webRequest } from '../_shared/gemini.ts';
import { HttpError, json, serve, todayKyiv } from '../_shared/http.ts';
import { openFoodFacts } from '../_shared/off.ts';
import { type PhotoData, scanProduct, type ScanInput } from '../_shared/scan.ts';

/** ~6 МБ base64 ≈ 4.5 МБ JPEG; клієнт надсилає ≤1024 px, тож це з великим запасом. */
const MAX_IMAGE_CHARS = 6_000_000;

/** Застосунок чекає 45 с: усі спроби мають вкластися раніше. */
const BUDGET_MS = 38_000;
const ATTEMPT_MS = 14_000;

/** Фото → основна модель → запасна → ще раз обидві з паузою. */
async function readPhoto(image: string, needName: boolean, todayIso: string): Promise<PhotoData> {
  const { main, backup } = scanModels();
  const attempt = (model: string, delayMs = 0): Attempt<PhotoData> => ({
    provider: model,
    delayMs,
    run: (timeoutMs) => photoRequest(image, needName, todayIso, model, timeoutMs),
  });
  const { value } = await firstSuccess(
    [attempt(main), attempt(backup), attempt(main, 1_500), attempt(backup, 2_500)],
    {
      budgetMs: BUDGET_MS,
      attemptMs: ATTEMPT_MS,
      onFail: (provider, e) =>
        console.warn(
          JSON.stringify({
            level: 'warn',
            message: 'scan attempt',
            provider,
            status: statusOf(e),
            error: String(e).slice(0, 200),
          }),
        ),
    },
  );
  return value;
}

function parseInput(body: unknown): ScanInput {
  const b = (body ?? {}) as Record<string, unknown>;
  const image = b.imageBase64;
  if (typeof image !== 'string' || image.length < 16 || image.length > MAX_IMAGE_CHARS) {
    throw new HttpError(400, 'bad_image');
  }
  const mode = b.mode === 'date_only' ? 'date_only' : 'full';
  return {
    imageBase64: image,
    mode,
    barcode: typeof b.barcode === 'string' ? b.barcode : null,
    knownName: typeof b.knownName === 'string' ? b.knownName : null,
  };
}

/** scan-product (SPEC §8.4): ліміт → OFF / Gemini (фото + пошук) → ScanResult. Збій ШІ не забирає спробу. */
serve(async (req) => {
  const userId = await requireUser(req);
  const input = parseInput(await req.json().catch(() => null));
  await consumeQuota(userId, 'scans');
  const todayIso = todayKyiv();
  try {
    const result = await scanProduct(input, {
      off: openFoodFacts,
      web: webRequest,
      photo: (image, needName) => readPhoto(image, needName, todayIso),
      todayIso,
      log: (message, data) => console.log(JSON.stringify({ level: 'info', message, ...data })),
    });
    return json(result);
  } catch (e) {
    await refundQuota(userId, 'scans');
    if (e instanceof BusyError) throw new HttpError(503, 'busy');
    throw e;
  }
});
