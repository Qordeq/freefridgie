import { useFocusEffect } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { easeOutBezier, motion, space } from '@/shared/theme';

type Props = {
  children: ReactNode;
  /** true — під екраном немає нижньої панелі (padding-bottom 24 замість 100). */
  noBar?: boolean;
  /** Власний нижній відступ (напр. 20 на екрані продукту). */
  bottom?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * .scr — абсолютний екран: padding 54/18/100, колонка з gap 12.
 * Анімація появи (@keyframes in): opacity 0→1, translateY 14→0, scale .98→1, 450 мс.
 * blur(6px) з CSS нативно не анімується — пропущено (затверджене наближення).
 */
export function Screen({ children, noBar, bottom, gap = space.gap, style, testID }: Props) {
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const p = useSharedValue(0);

  useFocusEffect(
    useCallback(() => {
      if (reduce) {
        p.set(1);
      } else {
        p.set(0);
        p.set(withTiming(1, { duration: motion.screenIn, easing: Easing.bezier(...easeOutBezier) }));
      }
      // Сцени прозорі (спільний фон AppBackground), тому неактивний екран ховаємо самі.
      return () => p.set(0);
    }, [p, reduce]),
  );

  const anim = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: 14 * (1 - p.value) }, { scale: 0.98 + 0.02 * p.value }],
  }));

  return (
    <Animated.View
      testID={testID}
      style={[
        styles.scr,
        {
          gap,
          paddingTop: Math.max(space.screenTop, insets.top + 7),
          paddingBottom: (bottom ?? (noBar ? space.screenBottomNoBar : space.screenBottom)) + insets.bottom,
        },
        anim,
        style,
      ]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scr: { flex: 1, paddingHorizontal: space.screenX, flexDirection: 'column' },
});
