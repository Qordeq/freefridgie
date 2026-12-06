import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Glass, PressableScale, Sheet, Tile, type IconName, type Tone } from '@/shared/ui';

/**
 * Кошик на екрані продукту (DECISIONS Q5): «Викинув» (discarded — зіпсувався)
 * або «Видалити» (додано помилково). Доповнення в стилі шита «Чужий продукт».
 */
export function TrashSheet({
  visible,
  onClose,
  onDiscard,
  onRemove,
}: {
  visible: boolean;
  onClose: () => void;
  onDiscard: () => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('product.trashTitle')}
      icon="trash"
      testID="trash-sheet">
      <Option
        icon="trash"
        tone="pr"
        title={t('product.discard')}
        hint={t('product.discardHint')}
        onPress={onDiscard}
        testID="trash-discard"
      />
      <Option
        icon="x"
        tone="ng"
        title={t('product.removeMistake')}
        hint={t('product.removeMistakeHint')}
        onPress={onRemove}
        testID="trash-remove"
      />
      <View style={styles.btns}>
        <Button label={t('product.cancel')} ghost height={48} textSize={15} onPress={onClose} />
      </View>
    </Sheet>
  );
}

function Option({
  icon,
  tone,
  title,
  hint,
  onPress,
  testID,
}: {
  icon: IconName;
  tone: Tone;
  title: string;
  hint: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <PressableScale onPress={onPress} accessibilityLabel={`${title}. ${hint}`} testID={testID}>
      <Glass style={styles.row}>
        <Tile icon={icon} tone={tone} solid />
        <View style={styles.text}>
          <AppText weight="bold">{title}</AppText>
          <AppText variant="muted">{hint}</AppText>
        </View>
      </Glass>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12 },
  text: { flex: 1 },
  btns: { flexDirection: 'row' },
});
