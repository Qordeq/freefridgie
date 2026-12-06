import { useEffect, useState } from 'react';

import { getSupabase } from '@/services/supabase/client';

import { toAccount, type Account } from '../model/auth';

/** Поточний користувач Supabase (null — ще немає сесії або бекенд не налаштовано). */
export function useAccount(): Account | null {
  const [account, setAccount] = useState<Account | null>(null);
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    let alive = true;
    void sb.auth.getSession().then(({ data }) => {
      if (alive) setAccount(toAccount(data.session?.user));
    });
    const { data } = sb.auth.onAuthStateChange((_event, session) => setAccount(toAccount(session?.user)));
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return account;
}

/** Чи увійшов користувач у справжній акаунт (не анонім) — потрібно для спільних холодильників. */
export function useIsRegistered(): boolean {
  const account = useAccount();
  return account !== null && !account.isAnonymous;
}
