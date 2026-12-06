import { consumeQuota, requireUser } from '../_shared/auth.ts';
import { photoRequest, webRequest } from '../_shared/gemini.ts';
import { HttpError, json, serve, todayKyiv } from '../_shared/http.ts';
import { openFoodFacts } from '../_shared/off.ts';
import { scanProduct, type ScanInput } from '../_shared/scan.ts';

/** ~6 МБ base64 ≈ 4.5 МБ JPEG; клієнт надсилає ≤1024 px, тож це з великим запасом. */
const MAX_IMAGE_CHARS = 6_000_000;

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

/** scan-product (SPEC §8.4): ліміт → OFF / Gemini (фото + пошук) → ScanResult. */
serve(async (req) => {
  const userId = await requireUser(req);
  const input = parseInput(await req.json().catch(() => null));
  await consumeQuota(userId, 'scans');
  const todayIso = todayKyiv();
  const result = await scanProduct(input, {
    off: openFoodFacts,
    web: webRequest,
    photo: (image, needName) => photoRequest(image, needName, todayIso),
    todayIso,
    log: (message, data) => console.log(JSON.stringify({ level: 'info', message, ...data })),
  });
  return json(result);
});
