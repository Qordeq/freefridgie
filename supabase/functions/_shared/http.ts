/** CORS потрібен лише для веб-перегляду під час розробки; мобільний клієнт його ігнорує. */
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Помилка з HTTP-статусом і кодом для клієнта (429 limit → тост про ліміт). */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

/** Сьогоднішня дата за Києвом у форматі YYYY-MM-DD (дати придатності — календарні). */
export function todayKyiv(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(now);
}

/** Обгортка обробника: OPTIONS, лише POST, перетворення помилок на JSON-відповіді. */
export function serve(handler: (req: Request) => Promise<Response>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
    try {
      return await handler(req);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.code }, e.status);
      console.error(JSON.stringify({ level: 'error', message: e instanceof Error ? e.message : String(e) }));
      return json({ error: 'server' }, 500);
    }
  });
}
