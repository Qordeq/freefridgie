import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { fixed, useTheme } from '@/shared/theme';
import { AppText, Button, Glass, Spinner } from '@/shared/ui';

/** .flash (білий спалах 0.9 → 0 за 0.6 с) + панель «Розпізнаю назву і дату» з обертовою блискавкою. */
export function CameraBusy() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const o = useSharedValue(reduce ? 0 : 0.9);

  useEffect(() => {
    if (!reduce) o.set(withTiming(0, { duration: 600 }));
  }, [o, reduce]);

  const flash = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.flash, flash]} />
      <Glass blur style={styles.panel} testID="camera-busy">
        <View style={styles.busyRow} accessibilityRole="progressbar" accessibilityLabel={t('camera.reading')}>
          <Spinner color={colors.ac} />
          <AppText weight="bold">{t('camera.reading')}</AppText>
        </View>
      </Glass>
    </>
  );
}

/** Помилка розпізнавання (SPEC §7.3): текст + «Повторити» / «Вручну». Доповнення в стилі панелі вище. */
export function CameraError({
  message,
  onRetry,
  onManual,
}: {
  message: string;
  onRetry: () => void;
  onManual: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Glass blur style={[styles.panel, styles.errorPanel]} testID="camera-error">
      <AppText weight="bold" style={styles.center} accessibilityLiveRegion="polite">
        {message}
      </AppText>
      <View style={styles.btns}>
        <Button label={t('camera.retry')} icon="bolt" height={44} textSize={14} onPress={onRetry} />
        <Button label={t('camera.manual')} icon="tag" ghost height={44} textSize={14} onPress={onManual} />
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  flash: { backgroundColor: fixed.white },
  panel: { position: 'absolute', left: 40, right: 40, bottom: 24, padding: 12 },
  errorPanel: { left: 18, right: 18, gap: 10 },
  busyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  center: { textAlign: 'center' },
  btns: { flexDirection: 'row', gap: 8 },
});
