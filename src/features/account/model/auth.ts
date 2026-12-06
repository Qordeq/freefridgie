import type { AuthError as SupabaseAuthError, User } from '@supabase/supabase-js';
import * as WebBrowser from 'expo-web-browser';

import { useActiveFridgeStore } from '@/entities/fridge';
import { ensureSession, getSupabase } from '@/services/supabase/client';

/** Куди Supabase повертає після входу через Google (додати в Auth → URL Configuration → Redirect URLs). */
export const AUTH_REDIRECT = 'freefridgie://auth-callback';

export type AuthErrorKind =
  'invalid' | 'exists' | 'weak' | 'unconfirmed' | 'network' | 'unavailable' | 'cancelled' | 'unknown';

export type AuthResult = { ok: true; needsConfirm?: boolean } | { ok: false; error: AuthErrorKind };

export type Account = {
  id: string;
  isAnonymous: boolean;
  email: string | null;
  name: string | null;
};

export function toAccount(user: User | null | undefined): Account | null {
  if (!user) return null;
  const meta = user.user_metadata as Record<string, unknown>;
  const pick = (k: string) => (typeof meta[k] === 'string' && meta[k] ? (meta[k] as string) : null);
  return {
    id: user.id,
    isAnonymous: user.is_anonymous === true,
    email: user.email ?? null,
    name: pick('full_name') ?? pick('name') ?? user.email?.split('@')[0] ?? null,
  };
}

/** Помилки Supabase Auth → короткі коди для перекладених повідомлень. */
export function authErrorKind(error: Pick<SupabaseAuthError, 'code' | 'status' | 'message'>): AuthErrorKind {
  switch (error.code) {
    case 'invalid_credentials':
      return 'invalid';
    case 'user_already_exists':
    case 'email_exists':
      return 'exists';
    case 'weak_password':
      return 'weak';
    case 'email_not_confirmed':
      return 'unconfirmed';
  }
  if (!error.status || /network|fetch/i.test(error.message)) return 'network';
  return 'unknown';
}

const fail = (error: AuthErrorKind): AuthResult => ({ ok: false, error });

export async function signUpWithEmail(email: string, password: string, name: string): Promise<AuthResult> {
  const sb = getSupabase();
  if (!sb) return fail('unavailable');
  const { data, error } = await sb.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { full_name: name.trim() }, emailRedirectTo: AUTH_REDIRECT },
  });
  if (error) return fail(authErrorKind(error));
  // Із «Confirm email» Supabase не дає сесію, доки лист не підтверджено (анонімна сесія лишається).
  return { ok: true, needsConfirm: !data.session };
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const sb = getSupabase();
  if (!sb) return fail('unavailable');
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  return error ? fail(authErrorKind(error)) : { ok: true };
}

/** Одноразові коди, вже обміняні на сесію (повернення може прийти і з браузера, і як deep link). */
const exchanged = new Set<string>();

export async function completeOAuth(url: string): Promise<AuthResult> {
  const sb = getSupabase();
  if (!sb) return fail('unavailable');
  const params = new URL(url).searchParams;
  const code = params.get('code');
  if (!code) return fail(params.get('error') === 'access_denied' ? 'cancelled' : 'unknown');
  if (exchanged.has(code)) return { ok: true };
  exchanged.add(code);
  const { error } = await sb.auth.exchangeCodeForSession(code);
  return error ? fail(authErrorKind(error)) : { ok: true };
}

/** Вхід через Google: системний браузер → Supabase → freefridgie://auth-callback?code=… (PKCE). */
export async function signInWithGoogle(): Promise<AuthResult> {
  const sb = getSupabase();
  if (!sb) return fail('unavailable');
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: AUTH_REDIRECT, skipBrowserRedirect: true },
  });
  if (error || !data.url) return fail(error ? authErrorKind(error) : 'unknown');
  const res = await WebBrowser.openAuthSessionAsync(data.url, AUTH_REDIRECT);
  if (res.type !== 'success') return fail('cancelled');
  return completeOAuth(res.url);
}

/**
 * Вихід: дані акаунта лишаються на сервері, телефон стає «чистим» анонімом
 * (синхронізація помітить зміну користувача й очистить локальні записи).
 */
export async function signOut(): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  await sb.auth.signOut({ scope: 'local' });
  useActiveFridgeStore.getState().setActive(null);
  await ensureSession();
}

/** Ім'я, яке бачать інші учасники спільних холодильників. */
export async function updateDisplayName(name: string): Promise<boolean> {
  const sb = getSupabase();
  const value = name.trim().slice(0, 40);
  if (!sb || !value) return false;
  const { data } = await sb.auth.getSession();
  const id = data.session?.user.id;
  if (!id) return false;
  const { error } = await sb.from('profiles').update({ display_name: value }).eq('id', id);
  if (error) return false;
  await sb.auth.updateUser({ data: { full_name: value } });
  return true;
}
