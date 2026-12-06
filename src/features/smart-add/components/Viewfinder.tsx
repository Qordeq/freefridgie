import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { motion, radius, useTheme } from '@/shared/theme';

/**
 * .vf — видошукач: скляна рамка радіусом 28, 4 світні кути .cn (38×38, 3px, колір акценту теми)
 * і лінія сканування .scl (12% → 86%, 2 с, alternate). children — живе зображення камери (етап 5).
 */
export function Viewfinder({ children }: { children?: ReactNode }) {
  const { colors } = useTheme();
  const [h, setH] = useState(0);
  const reduce = useReducedMotion();
  const p = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    p.set(
      withRepeat(withTiming(1, { duration: motion.scanLine, easing: Easing.inOut(Easing.ease) }), -1, true),
    );
  }, [p, reduce]);

  const line = useAnimatedStyle(() => ({ top: h * (0.12 + 0.74 * p.value) }));
  const onLayout = (e: LayoutChangeEvent) => setH(e.nativeEvent.layout.height);

  const corner = {
    borderColor: colors.ac,
    filter: [{ dropShadow: { offsetX: 0, offsetY: 0, standardDeviation: 8, color: colors.ac } }],
  };
  return (
    <View style={[styles.vf, { backgroundColor: colors.sf, borderColor: colors.ln }]} onLayout={onLayout}>
      {children}
      <View style={[styles.cn, styles.tl, corner]} />
      <View style={[styles.cn, styles.tr, corner]} />
      <View style={[styles.cn, styles.bl, corner]} />
      <View style={[styles.cn, styles.br, corner]} />
      <Animated.View
        style={[styles.scl, { backgroundColor: colors.ac, boxShadow: `0 0 18px 3px ${colors.glow}` }, line]}
      />
    </View>
  );
}

const C = 38;

const styles = StyleSheet.create({
  vf: {
    flex: 1,
    borderRadius: radius.viewfinder,
    overflow: 'hidden',
    borderWidth: 1,
  },
  cn: { position: 'absolute', width: C, height: C, borderWidth: 3 },
  tl: { left: 18, top: 18, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 16 },
  tr: { right: 18, top: 18, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 16 },
  bl: { left: 18, bottom: 18, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 16 },
  br: { right: 18, bottom: 18, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 16 },
  scl: {
    position: 'absolute',
    left: '8%',
    right: '8%',
    height: 2,
  },
});
