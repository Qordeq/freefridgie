import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold';
import { useFonts } from '@expo-google-fonts/manrope/useFonts';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useSync } from '@/features/account';
import { NotificationsHost } from '@/features/notifications';
import { useSettingsStore } from '@/features/settings';
import { useDatabase } from '@/services/db';
import { QueryProvider } from '@/services/query/QueryProvider';
import { useSupabaseSession } from '@/services/supabase/client';
import { i18n, initI18n } from '@/shared/i18n';
import { space, ThemeProvider } from '@/shared/theme';
import { AppBackground, ErrorState, ToastHost } from '@/shared/ui';

void SplashScreen.preventAutoHideAsync();
// MMKV читається синхронно — мова відома ще до першого рендера.
initI18n(useSettingsStore.getState().language);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_800ExtraBold,
  });
  // Міграції SQLite до першого екрана: інвентар читається лише з готової схеми.
  const database = useDatabase();
  // Анонімний вхід Supabase у фоні (потрібен лише для розпізнавання й рецептів).
  useSupabaseSession();
  // Синхронізація з сервером (спільні холодильники, резервна копія акаунта) — коли БД готова.
  useSync(database.ready);
  const themeName = useSettingsStore((s) => s.theme);
  const language = useSettingsStore((s) => s.language);

  useEffect(() => {
    if (i18n.language !== language) void i18n.changeLanguage(language);
  }, [language]);

  useEffect(() => {
    const dbSettled = database.ready || database.error;
    if ((fontsLoaded || fontError) && dbSettled) void SplashScreen.hideAsync();
  }, [fontsLoaded, fontError, database.ready, database.error]);

  const isLight = themeName === 'light';
  // Фон малює AppBackground — навігатори прозорі.
  const navTheme = useMemo(() => {
    const base = isLight ? DefaultTheme : DarkTheme;
    return { ...base, colors: { ...base.colors, background: 'transparent', card: 'transparent' } };
  }, [isLight]);

  if ((!fontsLoaded && !fontError) || (!database.ready && !database.error)) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryProvider>
          <ThemeProvider name={themeName}>
            <NavThemeProvider value={navTheme}>
              <AppBackground />
              {database.error ? (
                <View style={styles.fatal}>
                  <ErrorState title={i18n.t('app.dbError')} />
                </View>
              ) : (
                <>
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      contentStyle: styles.transparent,
                      animation: 'fade',
                    }}>
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="onboarding" />
                    <Stack.Screen
                      name="add"
                      options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
                    />
                    <Stack.Screen name="product/[id]" />
                    <Stack.Screen name="product/edit/[id]" />
                    <Stack.Screen name="recipe/[id]" />
                    <Stack.Screen name="shopping" />
                    <Stack.Screen name="auth" options={{ animation: 'slide_from_bottom' }} />
                    <Stack.Screen name="auth-callback" />
                    <Stack.Screen name="join" />
                    <Stack.Screen name="fridge/[id]" />
                  </Stack>
                  <NotificationsHost />
                </>
              )}
              <ToastHost />
              <StatusBar style={isLight ? 'dark' : 'light'} />
            </NavThemeProvider>
          </ThemeProvider>
        </QueryProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  transparent: { backgroundColor: 'transparent' },
  fatal: { flex: 1, justifyContent: 'center', padding: space.screenX },
});
