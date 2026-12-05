import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/shared/theme';
import { EmptyState, HeaderRow, Icon, Screen, ScreenTitle } from '@/shared/ui';

/**
 * «Сповіщення» (дизайн: isAlerts) — рішення 2: обчислюваний список продуктів, що псуються.
 * Етап 1: шапка з дзвіночком, що гойдається, і порожній стан. Список — етап 3.
 */
export function AlertsScreen() {
  const { t } = useTranslation();
  return (
    <Screen testID="alerts-screen">
      <HeaderRow>
        <ScreenTitle icon="bell" title={t('alerts.title')} />
        <SwingingBell />
      </HeaderRow>
      <EmptyState icon="leaf" title={t('alerts.empty')} />
    </Screen>
  );
}

/** @keyframes sw{25%{rotate(14deg)}75%{rotate(-14deg)}} 1.2s × 3, transform-origin: верх. */
function SwingingBell() {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const r = useSharedValue(0);

  useFocusEffect(
    useCallback(() => {
      if (reduce) return;
      const q = 300;
      const ease = Easing.inOut(Easing.ease);
      r.set(
        withRepeat(
          withSequence(
            withTiming(14, { duration: q, easing: ease }),
            withTiming(-14, { duration: q * 2, easing: ease }),
            withTiming(0, { duration: q, easing: ease }),
          ),
          3,
          false,
        ),
      );
    }, [r, reduce]),
  );

  // обертання навколо верхньої точки: зсув → поворот → зворотний зсув
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: -15 }, { rotate: `${r.value}deg` }, { translateY: 15 }],
  }));

  return (
    <Animated.View style={anim}>
      <Icon name="bell" size={30} color={colors.wa} />
    </Animated.View>
  );
}
