import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

/**
 * Клієнт Supabase (SPEC §8.1). Застосунок знає лише публічні URL та anon key —
 * жодних ключів Gemini/Groq чи service role.
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;

/** null — бекенд не налаштовано (.env порожній): працює все, крім розпізнавання й рецептів. */
export function getSupabase(): SupabaseClient | null {
  if (!url || !anonKey) return null;
  client ??= createClient(url, anonKey, {
    auth: {
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      // PKCE: вхід через Google повертає в застосунок одноразовий code, а не токени в URL.
      flowType: 'pkce',
    },
  });
  return client;
}

/** Анонімна сесія: при першому запуску — signInAnonymously(), далі — збережена в AsyncStorage. */
export async function ensureSession(): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const { data } = await sb.auth.getSession();
  if (data.session) return true;
  const { error } = await sb.auth.signInAnonymously();
  if (error) console.warn('[supabase] anonymous sign-in failed:', error.message);
  return !error;
}

/**
 * Монтується в кореневому layout: вхід при старті й автооновлення токена лише,
 * поки застосунок на екрані (рекомендація Supabase для React Native).
 */
export function useSupabaseSession() {
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    void ensureSession().catch(() => undefined);
    if (Platform.OS === 'web') return;
    if (AppState.currentState === 'active') void sb.auth.startAutoRefresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sb.auth.startAutoRefresh();
      else void sb.auth.stopAutoRefresh();
    });
    return () => sub.remove();
  }, []);
}
