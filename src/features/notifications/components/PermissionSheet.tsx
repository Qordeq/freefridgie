import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Sheet } from '@/shared/ui';

/**
 * Запит дозволу на сповіщення після першого продукту (SPEC §9: «Нагадати, коли йогурт буде псуватися?»).
 * Доповнення в стилі шита «Чужий продукт».
 */
export function PermissionSheet({
  name,
  time,
  onAccept,
  onLater,
}: {
  name: string | null;
  time: string;
  onAccept: () => void;
  onLater: () => void;
}) {
  const { t, i18n } = useTranslation();
  const product = name ? name.charAt(0).toLocaleLowerCase(i18n.language) + name.slice(1) : '';
  return (
    <Sheet
      visible={name !== null}
      onClose={onLater}
      title={t('reminders.prompt.title', { name: product })}
      icon="bell"
      testID="permission-sheet">
      <AppText variant="muted">{t('reminders.prompt.text', { time })}</AppText>
      <View style={styles.btns}>
        <Button
          label={t('reminders.prompt.accept')}
          height={48}
          textSize={15}
          onPress={onAccept}
          testID="permission-accept"
        />
        <Button label={t('reminders.prompt.later')} ghost height={48} textSize={15} onPress={onLater} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  btns: { flexDirection: 'row', gap: 8 },
});
