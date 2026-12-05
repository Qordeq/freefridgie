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

import { fixed, motion, radius } from '@/shared/theme';

/**
 * .vf — видошукач: скляна рамка радіусом 28, 4 світні кути .cn (38×38, 3px #7FD0FF)
 * і лінія сканування .scl (12% → 86%, 2 с, alternate). children — живе зображення камери (етап 5).
 */
export function Viewfinder({ children }: { children?: ReactNode }) {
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

  return (
    <View style={styles.vf} onLayout={onLayout}>
      {children}
      <View style={[styles.cn, styles.tl]} />
      <View style={[styles.cn, styles.tr]} />
      <View style={[styles.cn, styles.bl]} />
      <View style={[styles.cn, styles.br]} />
      <Animated.View style={[styles.scl, line]} />
    </View>
  );
}

const C = 38;
const glow = {
  filter: [{ dropShadow: { offsetX: 0, offsetY: 0, standardDeviation: 8, color: fixed.scan } }],
};

const styles = StyleSheet.create({
  vf: {
    flex: 1,
    borderRadius: radius.viewfinder,
    overflow: 'hidden',
    backgroundColor: fixed.viewfinderBg,
    borderWidth: 1,
    borderColor: fixed.viewfinderLine,
  },
  cn: { position: 'absolute', width: C, height: C, borderColor: fixed.scan, borderWidth: 3, ...glow },
  tl: { left: 18, top: 18, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 16 },
  tr: { right: 18, top: 18, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 16 },
  bl: { left: 18, bottom: 18, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 16 },
  br: { right: 18, bottom: 18, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 16 },
  scl: {
    position: 'absolute',
    left: '8%',
    right: '8%',
    height: 2,
    backgroundColor: fixed.scan,
    boxShadow: `0 0 18px 3px ${fixed.scan}`,
  },
});
