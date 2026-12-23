import { useEffect, useState } from 'react';

import { getSupabase } from '@/services/supabase/client';

import { toAccount, type Account } from '../model/auth';

/** Останній відомий користувач: екран, що відкривається, одразу знає, хто я. */
let lastKnown: Account | null = null;

/** Поточний користувач Supabase (null — ще немає сесії або бекенд не налаштовано). */
export function useAccount(): Account | null {
  const [account, setAccount] = useState<Account | null>(lastKnown);
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    let alive = true;
    const update = (next: Account | null) => {
      lastKnown = next;
      setAccount(next);
    };
    void sb.auth.getSession().then(({ data }) => {
      if (alive) update(toAccount(data.session?.user));
    });
    const { data } = sb.auth.onAuthStateChange((_event, session) => update(toAccount(session?.user)));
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
