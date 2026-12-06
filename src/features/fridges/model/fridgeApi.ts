import { randomUUID } from 'expo-crypto';

import { syncNow } from '@/features/account';
import { getFridgeRepository, MAX_FRIDGE_NAME, useActiveFridgeStore } from '@/entities/fridge';
import { getSupabase } from '@/services/supabase/client';

export type FridgeErrorKind = 'offline' | 'account' | 'invalid_code' | 'bad_name' | 'unknown';

export type FridgeResult<T> = { ok: true; value: T } | { ok: false; error: FridgeErrorKind };

/** Помилки RPC (raise exception 'invalid_code' …) → коди для перекладених повідомлень. */
export function fridgeErrorKind(error: { message?: string; code?: string } | null): FridgeErrorKind {
  const m = error?.message ?? '';
  if (m.includes('invalid_code')) return 'invalid_code';
  if (m.includes('account_required') || m.includes('not_authenticated')) return 'account';
  if (m.includes('bad_name')) return 'bad_name';
  if (/network|fetch|timeout/i.test(m) || !error?.code) return 'offline';
  return 'unknown';
}

/**
 * Дії зі спільними холодильниками виконує сервер (функції Supabase) — вони потребують мережі.
 * Після кожної дії одразу синхронізуємося, щоб локальна копія підхопила зміни.
 */
async function call<T>(fn: string, args: Record<string, unknown>): Promise<FridgeResult<T>> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'offline' };
  try {
    const { data, error } = await sb.rpc(fn, args);
    if (error) return { ok: false, error: fridgeErrorKind(error) };
    return { ok: true, value: data as T };
  } catch (e) {
    return { ok: false, error: fridgeErrorKind({ message: String(e) }) };
  }
}

const cleanName = (name: string) => name.trim().slice(0, MAX_FRIDGE_NAME);

export async function createSharedFridge(name: string): Promise<FridgeResult<string>> {
  const res = await call<string>('create_shared_fridge', { p_id: randomUUID(), p_name: cleanName(name) });
  if (res.ok) {
    // Одразу локально: перемкнутися можна навіть якщо синхронізація зараз не вдасться.
    getFridgeRepository().addShared(res.value, cleanName(name));
    useActiveFridgeStore.getState().setActive(res.value);
    void syncNow();
  }
  return res;
}

export async function renameFridge(id: string, name: string): Promise<FridgeResult<null>> {
  const res = await call<null>('rename_fridge', { p_fridge: id, p_name: cleanName(name) });
  if (res.ok) await syncNow();
  return res;
}

export function createInvite(id: string): Promise<FridgeResult<string>> {
  return call<string>('create_invite', { p_fridge: id });
}

export async function joinFridge(code: string): Promise<FridgeResult<string>> {
  const res = await call<string>('join_fridge', { p_code: code });
  if (res.ok) {
    await syncNow();
    useActiveFridgeStore.getState().setActive(res.value);
  }
  return res;
}

export async function leaveFridge(id: string): Promise<FridgeResult<null>> {
  const res = await call<null>('leave_fridge', { p_fridge: id });
  if (res.ok) {
    if (useActiveFridgeStore.getState().activeId === id) useActiveFridgeStore.getState().setActive(null);
    await syncNow();
  }
  return res;
}
