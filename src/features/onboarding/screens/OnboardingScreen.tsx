import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useSettingsStore } from '@/features/settings';
import { useTheme } from '@/shared/theme';
import { AppText, Button, Glass, HeroRing, PlainRow, Screen, Tile } from '@/shared/ui';

/** Онбординг (дизайн: isOnboard). Показується один раз — рішення 1. */
export function OnboardingScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const completeOnboarding = useSettingsStore((s) => s.completeOnboarding);

  const start = () => {
    completeOnboarding();
    router.replace('/');
  };

  return (
    <Screen noBar gap={18} style={styles.center}>
      {/* stroke-dashoffset:80 з 327 */}
      <HeroRing icon="fridge" color={colors.ac} fraction={1 - 80 / 327} />
      <AppText variant="h1" accessibilityRole="header" style={styles.title}>
        {t('onboarding.title')}
      </AppText>
      <Glass style={styles.card}>
        <PlainRow>
          <Tile icon="cam" />
          <AppText>{t('onboarding.photo')}</AppText>
        </PlainRow>
        <PlainRow>
          <Tile icon="bell" tone="py" solid />
          <AppText>{t('onboarding.alerts')}</AppText>
        </PlainRow>
        <PlainRow>
          <Tile icon="chef" />
          <AppText>{t('onboarding.recipes')}</AppText>
        </PlainRow>
      </Glass>
      <View style={styles.row}>
        <Button
          testID="onboarding-start"
          label={t('onboarding.start')}
          iconRight={{ name: 'back', rotate: 180 }}
          onPress={start}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center' },
  title: { textAlign: 'center' },
  card: { paddingVertical: 6, paddingHorizontal: 14 },
  row: { flexDirection: 'row' },
});
