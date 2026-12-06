import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { cameraPalette, CameraThemeProvider, fixed, size } from '@/shared/theme';
import { AppText, Chip, HeaderRow, IconButton, Screen } from '@/shared/ui';

import { Viewfinder } from '../components/Viewfinder';

/**
 * Камера (дизайн: isCamera; завжди темна — клас .dk, фон #0A1218).
 * Етап 1: верстка екрана. Живе зображення, штрихкод, фото й стани — етап 5.
 */
export function CameraScreen() {
  const { t } = useTranslation();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <CameraThemeProvider>
      <View style={[styles.root, { backgroundColor: cameraPalette.bg }]}>
        <Screen noBar>
          <HeaderRow>
            <IconButton icon="x" label={t('camera.close')} onPress={close} testID="camera-close" />
            <AppText weight="bold">{t('camera.title')}</AppText>
            {/* Доповнення: «Ввести вручну» (SPEC §6) — на місці порожнього слота шапки. */}
            <IconButton
              icon="tag"
              label={t('inventory.manual')}
              onPress={() => router.replace('/add/manual')}
              testID="camera-manual"
            />
          </HeaderRow>
          <Viewfinder />
          <View style={styles.chips}>
            <Chip glass icon="tag" label={t('camera.name')} />
            <Chip glass icon="cal" label={t('camera.date')} />
            <Chip glass icon="box" label={t('camera.barcode')} />
          </View>
          <Shutter label={t('camera.shoot')} />
        </Screen>
      </View>
    </CameraThemeProvider>
  );
}

/** .shut — затвор 76px: біле кільце 4px + біле ядро 54px зі світінням. */
function Shutter({ label, onPress }: { label: string; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.shut, pressed && { transform: [{ scale: 0.9 }] }]}>
      <View style={styles.shutIn} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  shut: {
    width: size.shutter,
    height: size.shutter,
    borderRadius: size.shutter / 2,
    borderWidth: 4,
    borderColor: fixed.white,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutIn: {
    width: size.shutterInner,
    height: size.shutterInner,
    borderRadius: size.shutterInner / 2,
    backgroundColor: fixed.white,
    boxShadow: `0 0 24px ${fixed.scanGlow}`,
  },
});
