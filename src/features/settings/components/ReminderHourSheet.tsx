import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Glass, Sheet, Stepper } from '@/shared/ui';

/** Вибір години нагадувань (рішення 11: тап на рядок «Нагадування о HH:MM»). Доповнення. */
export function ReminderHourSheet({
  visible,
  hour,
  onChange,
  onClose,
}: {
  visible: boolean;
  hour: number;
  onChange: (hour: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const time = `${String(hour).padStart(2, '0')}:00`;
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('settings.hourTitle')}
      icon="clock"
      testID="hour-sheet">
      <AppText variant="muted">{t('settings.hourHint')}</AppText>
      <Glass style={styles.row}>
        <AppText weight="extrabold" size={28} style={styles.time} accessibilityLiveRegion="polite">
          {time}
        </AppText>
        <Stepper
          lessLabel={t('settings.earlier')}
          moreLabel={t('settings.later')}
          onMinus={() => onChange(hour - 1)}
          onPlus={() => onChange(hour + 1)}
        />
      </Glass>
      <View style={styles.btns}>
        <Button label={t('settings.hourDone')} height={48} textSize={15} onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14 },
  time: { flex: 1 },
  btns: { flexDirection: 'row' },
});
