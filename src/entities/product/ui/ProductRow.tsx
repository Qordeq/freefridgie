import { StyleSheet, View } from 'react-native';

import { size } from '@/shared/theme';
import { AppText, Glass, Pill, PressableScale, Tile } from '@/shared/ui';

import type { ProductView } from './useProductView';

/**
 * .gl.row — рядок продукту (плитка + назва + підпис + пігулка терміну).
 * Використовується в пошуку на Головній (доповнення) і в «Сповіщеннях».
 */
export function ProductRow({
  view,
  subtitle,
  onPress,
  accessibilityLabel,
  testID,
}: {
  view: ProductView;
  subtitle?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const { tone, icon } = view.freshness;
  return (
    <PressableScale onPress={onPress} accessibilityLabel={accessibilityLabel ?? view.name} testID={testID}>
      <Glass style={styles.row}>
        <Tile icon={view.glyph} tone={tone} solid />
        <View style={styles.text}>
          <AppText weight="bold" numberOfLines={1}>
            {view.name}
          </AppText>
          {subtitle ? (
            <AppText variant="muted" numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {view.label ? <Pill tone={tone} icon={icon} label={view.label} /> : null}
      </Glass>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: size.rowMin,
  },
  text: { flex: 1, minWidth: 0 },
});
