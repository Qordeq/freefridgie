import { Platform, StyleSheet, View } from 'react-native';
import Animated, { Keyframe, useReducedMotion } from 'react-native-reanimated';

import { motion, size, useTheme } from '@/shared/theme';
import { AppText, Glass, Pill, PressableScale, Tile } from '@/shared/ui';

import type { ProductView } from './useProductView';

/**
 * .gl.row — рядок продукту (плитка + назва + підпис + пігулка терміну).
 * Використовується в пошуку на Головній (доповнення) і в «Сповіщеннях»
 * (там: власний заголовок, кольорова смуга зліва .a-pr/.a-py і пігулка лише з іконкою).
 */
export function ProductRow({
  view,
  title,
  subtitle,
  alert,
  index,
  onPress,
  accessibilityLabel,
  testID,
}: {
  view: ProductView;
  /** Текст замість назви (напр. «Молоко псується завтра»). */
  title?: string;
  subtitle?: string;
  /** Вигляд рядка сповіщення: смуга зліва, пігулка без тексту. */
  alert?: boolean;
  /** Порядковий номер для затримки появи (animation-delay: i·0.08s). */
  index?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const { tone, icon } = view.freshness;
  const accent =
    alert && tone === 'pr'
      ? { borderLeftWidth: 5, borderLeftColor: colors.er }
      : alert && tone === 'py'
        ? { borderLeftWidth: 5, borderLeftColor: colors.wa }
        : null;
  const text = title ?? view.name;

  return (
    <Animated.View
      entering={
        index === undefined || reduce || NO_ENTERING ? undefined : rowIn.delay(index * motion.alertStagger)
      }>
      <PressableScale onPress={onPress} accessibilityLabel={accessibilityLabel ?? text} testID={testID}>
        <Glass style={[styles.row, accent]}>
          <Tile icon={view.glyph} tone={tone} solid />
          <View style={styles.text}>
            <AppText weight="bold" numberOfLines={title ? 2 : 1}>
              {text}
            </AppText>
            {subtitle ? (
              <AppText variant="muted" numberOfLines={1}>
                {subtitle}
              </AppText>
            ) : null}
          </View>
          {alert ? (
            <Pill tone={tone} icon={icon} />
          ) : view.label ? (
            <Pill tone={tone} icon={icon} label={view.label} />
          ) : null}
        </Glass>
      </PressableScale>
    </Animated.View>
  );
}

/** У вебі (лише перегляд під час розробки) Reanimated лишає після Keyframe position:absolute. */
const NO_ENTERING = Platform.OS === 'web';

// @keyframes in .5s — як у картки на полиці.
const rowIn = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 14 }, { scale: 0.98 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
}).duration(motion.itemIn);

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
