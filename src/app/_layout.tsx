import {
  Manrope_400Regular,
  Manrope_600SemiBold,
  Manrope_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useSettingsStore } from '@/features/settings';
import { i18n, initI18n } from '@/shared/i18n';
import { ThemeProvider } from '@/shared/theme';
import { AppBackground, ToastHost } from '@/shared/ui';

void SplashScreen.preventAutoHideAsync();
// MMKV читається синхронно — мова відома ще до першого рендера.
initI18n(useSettingsStore.getState().language);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_800ExtraBold,
  });
  const themeName = useSettingsStore((s) => s.theme);
  const language = useSettingsStore((s) => s.language);

  useEffect(() => {
    if (i18n.language !== language) void i18n.changeLanguage(language);
  }, [language]);

  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  const isLight = themeName === 'light';
  // Фон малює AppBackground — навігатори прозорі.
  const navTheme = useMemo(() => {
    const base = isLight ? DefaultTheme : DarkTheme;
    return { ...base, colors: { ...base.colors, background: 'transparent', card: 'transparent' } };
  }, [isLight]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider name={themeName}>
          <NavThemeProvider value={navTheme}>
            <AppBackground />
            <Stack
              screenOptions={{ headerShown: false, contentStyle: styles.transparent, animation: 'fade' }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="onboarding" />
              <Stack.Screen
                name="add"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
            </Stack>
            <ToastHost />
            <StatusBar style={isLight ? 'dark' : 'light'} />
          </NavThemeProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  transparent: { backgroundColor: 'transparent' },
});
