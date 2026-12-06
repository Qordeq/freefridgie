import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { fixed, fontSize, motion, size, useTheme } from '@/shared/theme';

import { AppText } from './AppText';
import { Button } from './controls';
import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';

/** .hd — рядок шапки: space-between, gap 10. */
export function HeaderRow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.hd, style]}>{children}</View>;
}

/** .ttl — іконка 34 (--ac) + h1. */
export function ScreenTitle({ icon, title, small }: { icon: IconName; title: string; small?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.ttl}>
      <Icon name={icon} size={size.title} color={colors.ac} />
      <AppText variant="h1" accessibilityRole="header" size={small ? fontSize.h1Small : undefined}>
        {title}
      </AppText>
    </View>
  );
}

/** .gl.fld — скляний рядок поля (padding 12/14, gap 12). */
export function FieldRow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Glass style={[styles.fld, style]}>{children}</Glass>;
}

/** .fld без скла (рядки всередині картки онбордингу). */
export function PlainRow({ children }: { children: ReactNode }) {
  return <View style={styles.fld}>{children}</View>;
}

/** .shh — заголовок секції (14px/800, --tm). */
export function SectionHeader({ icon, children }: { icon?: IconName; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.shh}>
      {icon ? <Icon name={icon} size={20} color={colors.ac} /> : null}
      <AppText weight="extrabold" size={fontSize.shelfHead} color={colors.tm}>
        {children}
      </AppText>
    </View>
  );
}

const RING_C = 327; // stroke-dasharray у дизайні (2π·52)
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * .hero — іконка в кільці прогресу (кільце «заповнюється» за 1.2 с, сама іконка плаває 4 с).
 * fraction — частка заповнення (у онбордингу 1 − 80/327).
 */
export function HeroRing({
  icon,
  color,
  fraction,
  diameter = size.hero,
  iconSize = 68,
  glow = 14,
}: {
  icon: IconName;
  color: string;
  fraction: number;
  diameter?: number;
  iconSize?: number;
  /** Радіус drop-shadow іконки (14 в онбордингу, 12 на екрані продукту). */
  glow?: number;
}) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const draw = useSharedValue(reduce ? 1 : 0);
  const float = useSharedValue(0);
  const target = RING_C * (1 - fraction);

  useEffect(() => {
    if (reduce) return;
    draw.set(withTiming(1, { duration: motion.ring, easing: Easing.out(Easing.ease) }));
    float.set(
      withRepeat(withTiming(1, { duration: motion.float, easing: Easing.inOut(Easing.ease) }), -1, true),
    );
  }, [draw, float, reduce]);

  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: RING_C - (RING_C - target) * draw.value,
  }));
  const floatStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -8 * float.value }] }));

  return (
    <Animated.View style={[styles.hero, { width: diameter, height: diameter }, floatStyle]}>
      <Svg
        width={diameter}
        height={diameter}
        viewBox="0 0 120 120"
        style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
        <Circle cx={60} cy={60} r={52} stroke={colors.ln} strokeWidth={7} fill="none" />
        <AnimatedCircle
          cx={60}
          cy={60}
          r={52}
          stroke={color}
          strokeWidth={7}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={RING_C}
          animatedProps={ringProps}
        />
      </Svg>
      <View
        style={{
          filter: [{ dropShadow: { offsetX: 0, offsetY: 0, standardDeviation: glow, color: colors.glow } }],
        }}>
        <Icon name={icon} size={iconSize} color={colors.tt} />
      </View>
    </Animated.View>
  );
}

/** Порожній стан — у стилі онбордингу (кільце + текст). Доповнення до дизайну. */
export function EmptyState({
  icon,
  title,
  text,
  action,
  secondary,
}: {
  icon: IconName;
  title: string;
  text?: string;
  action?: { label: string; icon?: IconName; onPress: () => void };
  /** Друга дія — «скляна» кнопка під головною. */
  secondary?: { label: string; icon?: IconName; onPress: () => void };
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.state}>
      <HeroRing icon={icon} color={colors.ac} fraction={0.25} diameter={size.heroSmall} iconSize={48} />
      <AppText weight="extrabold" size={18} style={styles.center}>
        {title}
      </AppText>
      {text ? (
        <AppText variant="muted" style={styles.center}>
          {text}
        </AppText>
      ) : null}
      {action ? (
        <View style={styles.stateAction}>
          <Button label={action.label} icon={action.icon} onPress={action.onPress} />
        </View>
      ) : null}
      {secondary ? (
        <View style={styles.stateAction}>
          <Button label={secondary.label} icon={secondary.icon} ghost onPress={secondary.onPress} />
        </View>
      ) : null}
    </View>
  );
}

/** Стан помилки — плитка .sol.pr + текст + «Повторити». Доповнення до дизайну. */
export function ErrorState({
  title,
  retryLabel,
  onRetry,
}: {
  title: string;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.state}>
      <Glass style={styles.errorCard}>
        <View style={styles.errorRow}>
          <ErrorTile />
          <AppText weight="bold" style={styles.flex}>
            {title}
          </AppText>
        </View>
        {onRetry && retryLabel ? (
          <View style={styles.errorBtn}>
            <Button label={retryLabel} ghost height={46} textSize={14} onPress={onRetry} />
          </View>
        ) : null}
      </Glass>
    </View>
  );
}

function ErrorTile() {
  const { colors } = useTheme();
  return (
    <View style={[styles.errTile, { backgroundColor: colors.er }]}>
      <Icon name="alert" size={size.tileIcon} color={fixed.white} />
    </View>
  );
}

/** Обертова «блискавка» з камери (.spin #i-bolt: rotate 360°, 1 с, linear). */
export function Spinner({ color, size: s = size.icon }: { color: string; size?: number }) {
  const reduce = useReducedMotion();
  const r = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    r.set(withRepeat(withTiming(1, { duration: 1000, easing: Easing.linear }), -1, false));
  }, [r, reduce]);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value * 360}deg` }] }));
  return (
    <Animated.View style={st}>
      <Icon name="bolt" size={s} color={color} />
    </Animated.View>
  );
}

/** Завантаження: скляна плашка зі «блискавкою» і підписом (як «Розпізнаю назву і дату»). */
export function Loader({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.state} accessibilityRole="progressbar" accessibilityLabel={label}>
      <Glass blur style={styles.loader}>
        <Spinner color={colors.t} />
        <AppText weight="bold">{label}</AppText>
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  hd: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  ttl: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  fld: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  shh: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hero: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  state: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 30 },
  stateAction: { alignSelf: 'stretch', flexDirection: 'row', marginTop: 6 },
  center: { textAlign: 'center' },
  errorCard: { alignSelf: 'stretch', padding: 14, gap: 12 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  errorBtn: { flexDirection: 'row' },
  errTile: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  loader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 12,
    alignSelf: 'stretch',
    marginHorizontal: 22,
  },
});
