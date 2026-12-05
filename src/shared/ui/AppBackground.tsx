import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { motion, useTheme } from '@/shared/theme';

/**
 * Фон застосунку: --bg + дві розмиті «плями» .o1/.o2,
 * що повільно пливуть (@keyframes dr: translate(40px,60px) scale(1.15), 9s alternate).
 */
export function AppBackground() {
  const { colors } = useTheme();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, { backgroundColor: colors.bg }]}>
      <Orb color={colors.o1} size={340} style={{ top: -90, left: -70 }} delayed={false} id="o1" />
      <Orb color={colors.o2} size={300} style={{ right: -110, bottom: 90 }} delayed id="o2" />
    </View>
  );
}

type OrbProps = {
  color: string;
  size: number;
  style: { top?: number; left?: number; right?: number; bottom?: number };
  delayed: boolean;
  id: string;
};

function Orb({ color, size, style, delayed, id }: OrbProps) {
  const reduce = useReducedMotion();
  // animation-delay:-4s → друга пляма стартує з середини циклу
  const p = useSharedValue(delayed ? motion.orbDelay / motion.orb : 0);

  useEffect(() => {
    if (reduce) return;
    const ease = Easing.inOut(Easing.ease);
    const loop = withRepeat(withTiming(0, { duration: motion.orb, easing: ease }), -1, true);
    const firstLeg = withTiming(1, { duration: motion.orb - (delayed ? motion.orbDelay : 0), easing: ease });
    p.set(withSequence(firstLeg, loop));
  }, [delayed, p, reduce]);

  const anim = useAnimatedStyle(() => ({
    transform: [{ translateX: 40 * p.value }, { translateY: 60 * p.value }, { scale: 1 + 0.15 * p.value }],
  }));

  return (
    <Animated.View style={[{ position: 'absolute', width: size, height: size }, style, anim]}>
      <Svg width={size} height={size}>
        <Defs>
          {/* radial-gradient(circle, c, transparent 70%) — довжина променя = farthest-corner */}
          <RadialGradient id={id} cx="50%" cy="50%" r="70.7%" fx="50%" fy="50%">
            <Stop offset="0" stopColor={color} />
            <Stop offset="0.7" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={size} height={size} rx={size / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

// .app { overflow: hidden } — плями не виходять за межі екрана
const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
