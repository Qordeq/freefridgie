import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { AppText, Button, Glass, Icon, PressableScale, Sheet, Tile } from '@/shared/ui';

import type { IngredientView } from '../hooks/useRecipeView';

/**
 * «Приготував» (SPEC §10.3): список використаних продуктів із галочками;
 * обрані → consumed. Доповнення в стилі шита «Чужий продукт».
 */
export function CookedSheet({
  visible,
  items,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  /** Лише продукти, які ще є вдома. */
  items: IngredientView[];
  onClose: () => void;
  onConfirm: (productIds: string[]) => void;
}) {
  const { t } = useTranslation();
  // Галочки за замовчуванням на всіх; скидаються щоразу, коли шит відкривають заново.
  const [unchecked, setUnchecked] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setUnchecked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const chosen = items.map((i) => i.productId!).filter((id) => !unchecked.has(id));
  const close = () => {
    setUnchecked(new Set());
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title={t('recipe.cookedTitle')}
      icon="check"
      testID="cooked-sheet">
      <AppText variant="muted">
        {items.length > 0 ? t('recipe.cookedHint') : t('recipe.nothingToMark')}
      </AppText>
      {items.map((i) => (
        <Row
          key={i.key}
          item={i}
          checked={!unchecked.has(i.productId!)}
          onPress={() => toggle(i.productId!)}
        />
      ))}
      <View style={styles.btns}>
        <Button label={t('recipe.cancel')} ghost height={48} textSize={15} onPress={close} />
        <Button
          label={t('recipe.cookedConfirm')}
          icon="check"
          height={48}
          textSize={15}
          disabled={chosen.length === 0}
          onPress={() => {
            setUnchecked(new Set());
            onConfirm(chosen);
          }}
          testID="cooked-confirm"
        />
      </View>
    </Sheet>
  );
}

function Row({ item, checked, onPress }: { item: IngredientView; checked: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityLabel={item.name}
      accessibilityState={{ checked }}
      scaleTo={0.97}
      testID={`cooked-item-${item.productId}`}>
      <Glass style={styles.row}>
        <Tile icon={item.glyph} />
        <AppText weight="bold" style={styles.flex}>
          {item.name}
        </AppText>
        <View
          accessibilityState={{ checked }}
          style={[
            styles.box,
            checked ? { backgroundColor: colors.ac, borderColor: colors.ac } : { borderColor: colors.ln },
          ]}>
          {checked ? <Icon name="check" size={16} color={colors.bg} /> : null}
        </View>
      </Glass>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12 },
  flex: { flex: 1 },
  box: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btns: { flexDirection: 'row', gap: 8 },
});
