import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { AUTH_REDIRECT, completeOAuth, syncNow } from '@/features/account';
import { Loader, Screen } from '@/shared/ui';

/**
 * Повернення з Google-входу (freefridgie://auth-callback?code=…). Зазвичай код забирає
 * openAuthSessionAsync, але Android іноді відкриває посилання як звичайний deep link — тоді тут.
 */
export default function AuthCallback() {
  const { t } = useTranslation();
  const { code, error } = useLocalSearchParams<{ code?: string; error?: string }>();
  useEffect(() => {
    const query = new URLSearchParams();
    if (code) query.set('code', code);
    if (error) query.set('error', error);
    void completeOAuth(`${AUTH_REDIRECT}?${query.toString()}`).then((res) => {
      if (res.ok) void syncNow();
      router.replace('/settings');
    });
  }, [code, error]);
  return (
    <Screen noBar>
      <Loader label={t('auth.finishing')} />
    </Screen>
  );
}
