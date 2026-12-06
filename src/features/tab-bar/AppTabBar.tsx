import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { fixed, fontSize, lineHeight, motion, radius, size, space, useTheme } from '@/shared/theme';
import { AppText, Glass, Icon, type IconName } from '@/shared/ui';

import { gridColumns } from './gridColumns';
import { useAttentionBadge } from './useAttentionBadge';

type TabKey = 'index' | 'recipes' | 'alerts' | 'settings';

const TABS: Record<
  TabKey,
  { icon: IconName; label: 'tabs.products' | 'tabs.recipes' | 'tabs.alerts' | 'tabs.profile' }
> = {
  index: { icon: 'fridge', label: 'tabs.products' },
  recipes: { icon: 'chef', label: 'tabs.recipes' },
  alerts: { icon: 'bell', label: 'tabs.alerts' },
  settings: { icon: 'user', label: 'tabs.profile' },
};

/**
 * .bar — плаваюча скляна панель (left/right/bottom 14, висота 72, радіус 30),
 * 5 колонок: Продукти · Рецепти · FAB-камера · Сповіщення (бейдж) · Профіль.
 */
export function AppTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const badge = useAttentionBadge();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r): r is typeof r & { name: TabKey } => r.name in TABS);
  const activeName = state.routes[state.index]?.name;

  // Ширина панелі — від ширини екрана, а не з onLayout: на Android (Fabric) onLayout тут не приходив,
  // і без ширини всі кнопки злипалися в лівому куті.
  const { width: screenW } = useWindowDimensions();
  const outerW = Math.max(0, screenW - 2 * space.barInset);
  const innerW = Math.max(0, outerW - 2 * BAR_PADDING - 2 * BAR_BORDER);
  // Ширини колонок як у CSS-сітці дизайну (див. gridColumns); поки підписи не виміряні — порівну.
  const [labelW, setLabelW] = useState<Partial<Record<TabKey, number>>>({});
  const measured = ORDER.every((k) => k === 'fab' || labelW[k] != null);
  const cols = gridColumns(
    innerW,
    ORDER.map((k) => (k === 'fab' ? size.fab : measured ? (labelW[k] ?? 0) + 2 * TB_PADDING : 0)),
  );
  // Лише width, без flex: на Android Yoga з flex:1 бере flexBasis 0 замість width → колонки нульової ширини.
  const colStyle = (i: number) => ({ width: cols[i] });

  const cell = (name: TabKey, i: number) => {
    const route = routes.find((r) => r.name === name);
    if (!route) return <View key={name} style={[styles.cell, colStyle(i)]} />;
    const cfg = TABS[name];
    return (
      <TabButton
        key={route.key}
        icon={cfg.icon}
        label={t(cfg.label)}
        active={activeName === name}
        badge={name === 'alerts' ? badge : 0}
        onPress={() => navigateToTab(route.key)}
        style={colStyle(i)}
      />
    );
  };

  return (
    <Glass
      blur
      background={colors.bar}
      style={[
        styles.bar,
        { width: outerW, bottom: space.barInset + insets.bottom, borderRadius: radius.bar },
      ]}>
      <View style={styles.row}>
        {ORDER.map((k, i) =>
          k === 'fab' ? (
            <View key="fab" style={[styles.cell, colStyle(i)]}>
              <Fab label={t('tabs.addPhoto')} onPress={() => router.push('/add/camera')} />
            </View>
          ) : (
            cell(k, i)
          ),
        )}
      </View>
      {/* Невидимі підписи для вимірювання природної ширини (min-content колонки). */}
      <View style={styles.measure} pointerEvents="none" aria-hidden>
        {ORDER.filter((k): k is TabKey => k !== 'fab').map((k) => (
          <AppText
            key={k}
            weight="bold"
            size={fontSize.tab}
            style={styles.measureText}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              setLabelW((p) => (p[k] === w ? p : { ...p, [k]: w }));
            }}>
            {t(TABS[k].label)}
          </AppText>
        ))}
      </View>
    </Glass>
  );
}

const ORDER: (TabKey | 'fab')[] = ['index', 'recipes', 'fab', 'alerts', 'settings'];
/** UA-відступ <button> (padding: 1px 6px), що входить у min-content колонки. */
const TB_PADDING = 6;
/** .bar { padding: 0 6px } */
const BAR_PADDING = 6;
/** Рамка .gl (1px). */
const BAR_BORDER = 1;

function TabButton({
  icon,
  label,
  active,
  badge,
  onPress,
  style,
}: {
  icon: IconName;
  label: string;
  active: boolean;
  badge: number;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const pop = useSharedValue(0);

  // @keyframes pop{40%{transform:scale(1.3) rotate(-8deg)}} .5s — при активації вкладки
  useEffect(() => {
    if (!active || reduce) return;
    pop.set(
      withSequence(
        withTiming(1, { duration: motion.pop * 0.4 }),
        withTiming(0, { duration: motion.pop * 0.6 }),
      ),
    );
  }, [active, pop, reduce]);

  const iconAnim = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + 0.3 * pop.value }, { rotate: `${-8 * pop.value}deg` }],
  }));
  const fg = active ? colors.t : colors.tm;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={badge ? `${label}, ${badge}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.cell, styles.tb, style, pressed && styles.pressed]}>
      <View style={styles.iconWrap}>
        <Animated.View
          style={[
            iconAnim,
            active && {
              filter: [{ dropShadow: { offsetX: 0, offsetY: 0, standardDeviation: 8, color: colors.glow } }],
            },
          ]}>
          <Icon name={icon} size={size.tabIcon} color={fg} />
        </Animated.View>
        {badge > 0 ? (
          <View style={[styles.bdg, { backgroundColor: colors.er }]}>
            <AppText weight="extrabold" size={fontSize.pillSmall} color={fixed.white}>
              {badge}
            </AppText>
          </View>
        ) : null}
      </View>
      <AppText weight="bold" size={fontSize.tab} color={fg} style={styles.tbLabel} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const FAB = size.fab;

/** .fab — кругла кнопка камери 62px, піднята на 16px, з «пульсом» (pulse 2.4s). */
function Fab({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    pulse.set(
      withRepeat(withTiming(1, { duration: motion.pulse / 2, easing: Easing.inOut(Easing.ease) }), -1, true),
    );
  }, [pulse, reduce]);

  // box-shadow: 0 0 0 5px→11px var(--tint)
  const ring = useAnimatedStyle(() => {
    const spread = 5 + 6 * pulse.value;
    return {
      width: FAB + spread * 2,
      height: FAB + spread * 2,
      borderRadius: FAB / 2 + spread,
      left: -spread,
      top: -spread,
    };
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID="fab-camera"
      style={({ pressed }) => [
        styles.fab,
        { transform: [{ translateY: -size.fabLift }, { scale: pressed ? 0.93 : 1 }] },
      ]}>
      <Animated.View style={[styles.fabRing, { backgroundColor: colors.tint }, ring]} />
      <View style={[styles.fabBody, { boxShadow: `0 0 34px ${colors.glow}` }]}>
        <Svg width={FAB} height={FAB} style={StyleSheet.absoluteFill}>
          <Defs>
            {/* radial-gradient(circle at 30% 25%, #fff, var(--b2) 60%) */}
            <RadialGradient id="fab" cx={FAB * 0.3} cy={FAB * 0.25} r={63.6} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={fixed.white} />
              <Stop offset="0.6" stopColor={colors.b2} />
              <Stop offset="1" stopColor={colors.b2} />
            </RadialGradient>
          </Defs>
          <Circle cx={FAB / 2} cy={FAB / 2} r={FAB / 2} fill="url(#fab)" />
        </Svg>
        <View style={styles.fabIcon}>
          <Icon name="cam" size={size.fabIcon} color={fixed.onFab} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: space.barInset,
    height: size.bar,
    paddingHorizontal: BAR_PADDING,
    overflow: 'visible',
  },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  measure: { position: 'absolute', left: 0, top: 0, opacity: 0, flexDirection: 'row' },
  measureText: { position: 'absolute' },
  cell: { height: '100%', alignItems: 'center', justifyContent: 'center' },
  tb: { gap: 4 },
  pressed: { transform: [{ scale: 0.93 }] },
  iconWrap: { height: size.tabIcon, position: 'relative' },
  tbLabel: { lineHeight: lineHeight.tab },
  bdg: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 18,
    height: 18,
    borderRadius: radius.tabBadge,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  fab: { width: FAB, height: FAB },
  fabRing: { position: 'absolute' },
  fabIcon: { position: 'relative', zIndex: 1 },
  fabBody: {
    width: FAB,
    height: FAB,
    borderRadius: FAB / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
