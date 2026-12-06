import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import {
  AppText,
  Button,
  Glass,
  HeaderRow,
  HeaderSpacer,
  IconButton,
  Screen,
  ScreenTitle,
  SearchField,
  Segmented,
  toast,
} from '@/shared/ui';

import {
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  type AuthErrorKind,
  type AuthResult,
} from '../model/auth';
import { syncNow } from '../model/syncService';

type Mode = 'login' | 'register';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/settings'));
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD = 6;

/**
 * Вхід / реєстрація (доповнення в стилі дизайну). Без акаунта застосунок працює анонімно;
 * акаунт потрібен для спільних холодильників і щоб дані не губилися при зміні телефона.
 */
export function AuthScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthErrorKind | 'email' | 'password' | 'name' | null>(null);
  const [confirmSent, setConfirmSent] = useState(false);

  const finish = async (run: () => Promise<AuthResult>) => {
    setBusy(true);
    setError(null);
    try {
      const res = await run();
      if (!res.ok) {
        if (res.error !== 'cancelled') setError(res.error);
        return;
      }
      if (res.needsConfirm) {
        setConfirmSent(true);
        return;
      }
      void syncNow();
      toast(t('auth.welcome'), { icon: 'check', tone: 'ok' });
      goBack();
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    if (mode === 'register' && name.trim().length === 0) return setError('name');
    if (!EMAIL.test(email.trim())) return setError('email');
    if (password.length < MIN_PASSWORD) return setError('password');
    void finish(() =>
      mode === 'login' ? signInWithEmail(email, password) : signUpWithEmail(email, password, name),
    );
  };

  return (
    <Screen noBar bottom={20} testID="auth-screen">
      <HeaderRow>
        <IconButton icon="back" label={t('auth.back')} onPress={goBack} testID="auth-back" />
        <HeaderSpacer />
      </HeaderRow>
      <ScreenTitle icon="user" title={t(mode === 'login' ? 'auth.loginTitle' : 'auth.registerTitle')} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <AppText variant="muted">{t('auth.why')}</AppText>

          {confirmSent ? (
            <Glass style={styles.card}>
              <AppText weight="bold">{t('auth.confirmTitle')}</AppText>
              <AppText variant="muted">{t('auth.confirmText', { email: email.trim() })}</AppText>
              <View style={styles.row}>
                <Button
                  height={48}
                  textSize={15}
                  icon="check"
                  label={t('auth.confirmDone')}
                  onPress={() => {
                    setConfirmSent(false);
                    setMode('login');
                  }}
                  testID="auth-confirm-ok"
                />
              </View>
            </Glass>
          ) : (
            <>
              <Segmented<Mode>
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  setError(null);
                }}
                options={[
                  { value: 'login', label: t('auth.login') },
                  { value: 'register', label: t('auth.register') },
                ]}
              />
              {mode === 'register' ? (
                <SearchField
                  value={name}
                  onChangeText={setName}
                  placeholder={t('auth.name')}
                  icon="user"
                  autoCapitalize="words"
                  autoComplete="name"
                  maxLength={40}
                  testID="auth-name"
                />
              ) : null}
              <SearchField
                value={email}
                onChangeText={setEmail}
                placeholder={t('auth.email')}
                icon="mail"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                testID="auth-email"
              />
              <SearchField
                value={password}
                onChangeText={setPassword}
                placeholder={t('auth.password')}
                icon="lock"
                secure
                autoCapitalize="none"
                autoComplete={mode === 'login' ? 'password' : 'new-password'}
                onSubmit={submit}
                testID="auth-password"
              />
              {error ? (
                <AppText color={colors.er} testID="auth-error">
                  {t(`auth.errors.${error}`, { min: MIN_PASSWORD })}
                </AppText>
              ) : null}
              <View style={styles.row}>
                <Button
                  height={52}
                  icon={mode === 'login' ? 'user' : 'plus'}
                  label={t(mode === 'login' ? 'auth.submitLogin' : 'auth.submitRegister')}
                  disabled={busy}
                  onPress={submit}
                  testID="auth-submit"
                />
              </View>
              <AppText variant="muted" style={styles.or}>
                {t('auth.or')}
              </AppText>
              <View style={styles.row}>
                <Button
                  ghost
                  height={52}
                  icon="globe"
                  label={t('auth.google')}
                  disabled={busy}
                  onPress={() => void finish(signInWithGoogle)}
                  testID="auth-google"
                />
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 10, paddingBottom: 20 },
  row: { flexDirection: 'row' },
  card: { padding: 16, gap: 10 },
  or: { textAlign: 'center' },
});
