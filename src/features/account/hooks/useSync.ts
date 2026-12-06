import NetInfo from '@react-native-community/netinfo';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getSupabase } from '@/services/supabase/client';
import { onSyncRequested } from '@/services/sync/signal';

import { syncNow } from '../model/syncService';

/** Після локальної зміни чекаємо трохи: кілька швидких дій підуть одним запитом. */
const DEBOUNCE_MS = 1500;
/** Запасний інтервал, якщо Realtime-подію пропущено. */
const PERIOD_MS = 60_000;

/**
 * Фонова синхронізація (монтується один раз у кореневому layout, коли БД готова).
 * Тригери: вхід/зміна акаунта, локальні зміни, повернення в застосунок, поява мережі,
 * зміни інших учасників (Supabase Realtime) і раз на хвилину.
 */
export function useSync(enabled: boolean) {
  useEffect(() => {
    const sb = getSupabase();
    if (!enabled || !sb) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => void syncNow(), ms);
    };

    const offLocal = onSyncRequested(() => schedule(DEBOUNCE_MS));
    // Не викликаємо Supabase прямо в колбеку onAuthStateChange (рекомендація supabase-js) — лише таймер.
    const { data: auth } = sb.auth.onAuthStateChange((event, session) => {
      if (session && event !== 'TOKEN_REFRESHED') schedule(0);
    });
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') schedule(0);
    });
    let offline = false;
    const offNet = NetInfo.addEventListener((s) => {
      if (s.isConnected && offline) schedule(0);
      offline = s.isConnected === false;
    });
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') schedule(0);
    }, PERIOD_MS);

    // RLS пускає в канал лише рядки своїх холодильників.
    const remoteChange = () => schedule(400);
    const channel = sb
      .channel('fridge-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, remoteChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_items' }, remoteChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fridge_members' }, remoteChange)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'fridges' }, remoteChange)
      .subscribe();

    schedule(0);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      offLocal();
      auth.subscription.unsubscribe();
      app.remove();
      offNet();
      void sb.removeChannel(channel);
    };
  }, [enabled]);
}
