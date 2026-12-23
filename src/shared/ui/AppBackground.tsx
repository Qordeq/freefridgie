import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useSwing } from '@/shared/lib';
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

/** Плями розмиті й повільні: 10 змін за секунду на око не відрізнити від 60. */
const STEP_MS = 100;

type OrbProps = {
  color: string;
  size: number;
  style: { top?: number; left?: number; right?: number; bottom?: number };
  delayed: boolean;
  id: string;
};

function Orb({ color, size, style, delayed, id }: OrbProps) {
  // animation-delay:-4s → друга пляма стартує з середини циклу
  const p = useSwing(motion.orb, STEP_MS, delayed ? motion.orbDelay / motion.orb : 0);
  const to = (end: number, start = 0) => p.interpolate({ inputRange: [0, 1], outputRange: [start, end] });
  const anim = { transform: [{ translateX: to(40) }, { translateY: to(60) }, { scale: to(1.15, 1) }] };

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
