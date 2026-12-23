import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Keyframe,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type { OwnerMark } from '@/entities/fridge';
import { fixed, fontSize, motion, radius, size, useTheme } from '@/shared/theme';
import { AppText, OwnerBadge, Pill, Tile } from '@/shared/ui';

import type { ProductView } from './useProductView';

/**
 * .it — картка продукту на полиці (112×140): плитка з іконкою, назва, пігулка терміну,
 * бейдж «!»/цифра для простроченого й ≤3 днів. owner — мітка власника (спільний холодильник).
 */
export function ProductCard({
  view,
  owner,
  isNew,
  index = 0,
}: {
  view: ProductView;
  owner?: OwnerMark | null;
  isNew?: boolean;
  index?: number;
}) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const { tone, badge } = view.freshness;

  const frame =
    tone === 'pr'
      ? { borderColor: colors.er, boxShadow: `0 0 18px -4px ${colors.er}` }
      : tone === 'py'
        ? { borderColor: colors.wa }
        : tone === 'ng'
          ? { borderColor: colors.pl, borderStyle: 'dashed' as const }
          : { borderColor: colors.ln };

  return (
    <Animated.View
      entering={reduce || NO_ENTERING ? undefined : itemIn.delay(index * motion.stagger)}
      style={[styles.it, { backgroundColor: colors.sf }, frame]}>
      {isNew ? <NewGlow /> : null}
      {badge ? <Badge tone={tone} text={badge} /> : null}
      <Tile icon={view.glyph} tone={tone} solid />
      {owner ? (
        <View style={styles.owner}>
          <OwnerBadge {...owner} />
        </View>
      ) : null}
      <AppText weight="bold" numberOfLines={1}>
        {view.name}
      </AppText>
      <Pill tone={tone} label={view.label} small />
    </Animated.View>
  );
}

/**
 * У вебі (лише перегляд під час розробки) Reanimated після entering-анімації всередині
 * GestureDetector лишає картці position:absolute — ряд полиці «схлопується». На телефоні все гаразд.
 */
const NO_ENTERING = Platform.OS === 'web';

// @keyframes in .5s (з затримкою i*.06s)
const itemIn = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 14 }, { scale: 0.98 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
}).duration(motion.itemIn);

/** .bd — бейдж у правому верхньому куті з рамкою кольору фону. */
function Badge({ tone, text }: { tone: ProductView['freshness']['tone']; text: string }) {
  const { colors } = useTheme();
  const bg = tone === 'pr' ? colors.er : colors.wa;
  const fg = tone === 'pr' ? fixed.white : fixed.onWarn;
  return (
    <View style={[styles.bd, { backgroundColor: bg, borderColor: colors.bg }]} accessibilityElementsHidden>
      <AppText weight="extrabold" size={fontSize.badge} color={fg}>
        {text}
      </AppText>
    </View>
  );
}

/** .nw — двічі «спалахує» щойно доданий продукт (glow 1.6s × 2). */
function NewGlow() {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    const half = 800;
    p.set(withRepeat(withSequence(withTiming(1, { duration: half }), withTiming(0, { duration: half })), 2));
  }, [p, reduce]);
  const st = useAnimatedStyle(() => ({ opacity: p.value }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.glow, { borderColor: colors.ac, boxShadow: `0 0 26px ${colors.glow}` }, st]}
    />
  );
}

const styles = StyleSheet.create({
  it: {
    width: size.item.w,
    height: size.item.h,
    padding: 10,
    borderWidth: 2,
    borderRadius: radius.glass,
    gap: 8,
  },
  // Праворуч від плитки, нижче бейджа терміну.
  owner: { position: 'absolute', top: 28, right: 10 },
  bd: {
    position: 'absolute',
    top: -8,
    right: -6,
    minWidth: size.badge,
    height: size.badge,
    borderRadius: radius.badge,
    borderWidth: 2,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  // box-shadow 0 0 0 2px --ac — кільце зовні рамки 2px (absolute рахується від внутрішнього краю рамки).
  glow: {
    position: 'absolute',
    top: -4,
    left: -4,
    right: -4,
    bottom: -4,
    borderRadius: radius.glass + 2,
    borderWidth: 2,
  },
});
