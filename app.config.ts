import type { ExpoConfig } from 'expo/config';
import { withGradleProperties } from 'expo/config-plugins';

// Лише публічні значення. Секрети (Gemini, Groq) живуть тільки в Supabase.
/** Менший APK: без коду для чужих процесорів і без GIF/WebP, яких у застосунку немає. */
const ANDROID_SIZE: Record<string, string> = {
  // Код для 64-бітних телефонів. Емулятор на ПК потребує x86_64 (профіль emulator в eas.json).
  reactNativeArchitectures: process.env.ANDROID_ARCH ?? 'arm64-v8a',
  'expo.gif.enabled': 'false',
  'expo.webp.enabled': 'false',
};

function withSmallApk(config: ExpoConfig): ExpoConfig {
  return withGradleProperties(config, (c) => {
    c.modResults = c.modResults.filter((p) => p.type !== 'property' || !(p.key in ANDROID_SIZE));
    for (const [key, value] of Object.entries(ANDROID_SIZE))
      c.modResults.push({ type: 'property', key, value });
    return c;
  });
}

const config: ExpoConfig = {
  name: 'FreeFridgie',
  slug: 'freefridgie',
  version: '1.1.1',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'freefridgie',
  userInterfaceStyle: 'dark',
  backgroundColor: '#07111A',
  ios: {
    bundleIdentifier: 'com.freefridgie.app',
    supportsTablet: false,
    // Лише стандартне HTTPS — відповідь на питання App Store про шифрування.
    config: { usesNonExemptEncryption: false },
  },
  android: {
    package: 'com.freefridgie.app',
    adaptiveIcon: {
      backgroundColor: '#07111A',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'single',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    [
      'expo-router',
      {
        // SQLite у вебі (перегляд під час розробки) потребує SharedArrayBuffer.
        headers: {
          'Cross-Origin-Embedder-Policy': 'credentialless',
          'Cross-Origin-Opener-Policy': 'same-origin',
        },
      },
    ],
    'expo-localization',
    // Вхід через Google: сторінка Google відкривається в системному браузері (OAuth + PKCE).
    'expo-web-browser',
    // Камера лише для фото упаковки й штрихкоду: без мікрофона.
    [
      'expo-camera',
      {
        cameraPermission: 'Камера потрібна, щоб додавати продукти одним фото.',
        microphonePermission: false,
        recordAudioAndroid: false,
        barcodeScannerEnabled: true,
      },
    ],
    // Лише локальні нагадування (SPEC §9): без push-entitlement на iOS.
    ['expo-notifications', { color: '#7FD0FF', enableRemoteNotifications: false }],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#07111A',
        image: './assets/images/splash-icon.png',
        imageWidth: 120,
      },
    ],
  ],
  // Проєкт EAS (публічний ідентифікатор, не секрет): https://expo.dev/accounts/qordeq/projects/freefridgie
  owner: 'qordeq',
  extra: { eas: { projectId: '7be59eed-c679-4f39-977d-68693e6ec89a' } },
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
};

export default withSmallApk(config);
