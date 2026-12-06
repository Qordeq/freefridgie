import { createClient } from 'jsr:@supabase/supabase-js@2';

import { HttpError } from './http.ts';

const url = () => Deno.env.get('SUPABASE_URL') ?? '';

/** Користувач із JWT (анонімний вхід, SPEC §8.1). */
export async function requireUser(req: Request): Promise<string> {
  const header = req.headers.get('Authorization');
  const token = header?.replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'unauthorized');
  const client = createClient(url(), Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'unauthorized');
  return data.user.id;
}

const DEFAULT_LIMITS = { scans: 30, recipes: 15 } as const;

/** Витратити одну спробу з денного ліміту (SPEC §8.2); вичерпано → 429. */
export async function consumeQuota(userId: string, kind: 'scans' | 'recipes'): Promise<void> {
  const env = Number(Deno.env.get(kind === 'scans' ? 'MAX_SCANS_PER_DAY' : 'MAX_RECIPES_PER_DAY'));
  const limit = Number.isFinite(env) && env > 0 ? env : DEFAULT_LIMITS[kind];
  const admin = createClient(url(), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.rpc('consume_ai_quota', {
    p_user: userId,
    p_kind: kind,
    p_limit: limit,
  });
  if (error) throw new Error(`quota: ${error.message}`);
  if (data === null) throw new HttpError(429, 'limit');
}
