import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type AccessibilityState,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { fixed, fontSize, radius, size, useTheme } from '@/shared/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

/** :active { transform: scale(.93) } */
export function PressableScale({
  children,
  style,
  onPress,
  accessibilityLabel,
  accessibilityRole = 'button',
  disabled,
  scaleTo = 0.93,
  testID,
  hitSlop,
  accessibilityState,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'switch' | 'tab' | 'checkbox';
  disabled?: boolean;
  scaleTo?: number;
  testID?: string;
  /** Розширення зони дотику до 44×44 для дрібних кнопок. */
  hitSlop?: number;
  /** checked / selected для чекбоксів і перемикачів (читачі екрана). */
  accessibilityState?: AccessibilityState;
}) {
  return (
    <Pressable
      accessibilityState={accessibilityState}
      testID={testID}
      hitSlop={hitSlop}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [style, pressed && { transform: [{ scale: scaleTo }] }]}>
      {children}
    </Pressable>
  );
}

/** .ib — кругла кнопка-іконка 48×48 (іконка 26). */
export function IconButton({
  icon,
  label,
  onPress,
  size: s = size.iconButton,
  color,
  fill,
  testID,
  selected,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  size?: number;
  color?: string;
  fill?: string;
  testID?: string;
  /** Стан «увімкнено» (напр. ♥ збереженого рецепта). */
  selected?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      testID={testID}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      accessibilityLabel={label}
      style={[
        styles.ib,
        { width: s, height: s, borderRadius: s / 2, borderColor: colors.ln, backgroundColor: colors.sf },
      ]}>
      <Icon name={icon} size={size.iconButtonIcon} color={color ?? colors.t} fill={fill} />
    </PressableScale>
  );
}

/** Порожнє місце 48px у шапці (<span style="width:48px">). */
export function HeaderSpacer() {
  return <View style={{ width: size.iconButton }} />;
}

/** .btn — головна кнопка (градієнт --b1→--b2, світіння) або .btn.g — «скляна». */
export function Button({
  label,
  icon,
  iconRight,
  onPress,
  ghost,
  height = size.btn,
  textSize = fontSize.btn,
  style,
  disabled,
  testID,
}: {
  label: string;
  icon?: IconName;
  /** Іконка після тексту (напр. «Почати →»). */
  iconRight?: { name: IconName; rotate?: number };
  onPress?: () => void;
  ghost?: boolean;
  height?: number;
  textSize?: number;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  const fg = ghost ? colors.t : colors.onb;
  const content = (
    <>
      {icon ? <Icon name={icon} color={fg} /> : null}
      <AppText weight="extrabold" size={textSize} color={fg}>
        {label}
      </AppText>
      {iconRight ? (
        <View style={iconRight.rotate ? { transform: [{ rotate: `${iconRight.rotate}deg` }] } : undefined}>
          <Icon name={iconRight.name} color={fg} />
        </View>
      ) : null}
    </>
  );
  return (
    <PressableScale
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      style={[styles.btnWrap, { height, borderRadius: height / 2 }, disabled && { opacity: 0.5 }, style]}>
      {ghost ? (
        <View
          style={[
            styles.btnInner,
            { borderRadius: height / 2, backgroundColor: colors.sf, borderColor: colors.ln, borderWidth: 1 },
          ]}>
          {content}
        </View>
      ) : (
        <LinearGradient
          colors={[colors.b1, colors.b2]}
          style={[styles.btnInner, { borderRadius: height / 2, boxShadow: `0 0 22px ${colors.glow}` }]}>
          {content}
        </LinearGradient>
      )}
    </PressableScale>
  );
}

export type Tone = 'pr' | 'py' | 'pk' | 'ng';

/** Кольори статусів: .pr / .py / .pk / .ng (+ .sol — суцільні). */
export function useToneColors(tone: Tone, solid = false): { bg: string; fg: string; border?: string } {
  const { colors } = useTheme();
  if (solid) {
    if (tone === 'pr') return { bg: colors.er, fg: fixed.white };
    if (tone === 'py') return { bg: colors.wa, fg: fixed.onWarn };
    if (tone === 'ng') return { bg: colors.sf, fg: colors.tm, border: colors.pl };
  }
  if (tone === 'pr') return { bg: colors.erb, fg: colors.ert };
  if (tone === 'py') return { bg: colors.wab, fg: colors.wat };
  if (tone === 'pk') return { bg: colors.okb, fg: colors.okt };
  return { bg: colors.sf, fg: colors.tm };
}

/** .tile — плитка 48×48 з іконкою 28 (за замовчуванням --tint/--tt). */
export function Tile({
  icon,
  tone,
  solid,
  size: s = size.tile,
  rounded,
}: {
  icon: IconName;
  tone?: Tone;
  solid?: boolean;
  size?: number;
  rounded?: boolean;
}) {
  const { colors } = useTheme();
  const t = useToneColors(tone ?? 'pk', solid);
  const bg = tone ? t.bg : colors.tint;
  const fg = tone ? t.fg : colors.tt;
  return (
    <View
      style={[
        styles.tile,
        { width: s, height: s, borderRadius: rounded ? s / 2 : radius.tile, backgroundColor: bg },
        t.border && tone ? { borderWidth: 1, borderStyle: 'dashed', borderColor: t.border } : null,
      ]}>
      <Icon name={icon} size={size.tileIcon} color={fg} />
    </View>
  );
}

/** .pill — статус-пігулка (12px/700, радіус 14). */
export function Pill({
  tone,
  solid,
  icon,
  label,
  small,
  style,
}: {
  tone: Tone;
  solid?: boolean;
  icon?: IconName;
  label?: string;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useToneColors(tone, solid);
  return (
    <View
      style={[
        styles.pill,
        small ? styles.pillSmall : null,
        { backgroundColor: t.bg },
        t.border ? { borderWidth: 1, borderStyle: 'dashed', borderColor: t.border } : null,
        style,
      ]}>
      {icon ? <Icon name={icon} size={size.iconSmall} color={t.fg} /> : null}
      {label ? (
        <AppText
          weight="bold"
          size={small ? fontSize.pillSmall : fontSize.pill}
          color={t.fg}
          numberOfLines={1}>
          {label}
        </AppText>
      ) : null}
    </View>
  );
}

/** .ch — чип (12px/700, радіус 12). glass = .ch.gl */
export function Chip({
  label,
  icon,
  tone,
  glass,
  trailingIcon,
  onPress,
  style,
}: {
  label: string;
  icon?: IconName;
  tone?: Tone;
  glass?: boolean;
  trailingIcon?: IconName;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const t = useToneColors(tone ?? 'ng');
  const bg = glass || !tone ? colors.sf : t.bg;
  const fg = tone && !glass ? t.fg : colors.t;
  const body = (
    <>
      {icon ? <Icon name={icon} size={size.iconSmall} color={fg} /> : null}
      <AppText weight="bold" size={fontSize.pill} color={fg}>
        {label}
      </AppText>
      {trailingIcon ? <Icon name={trailingIcon} size={size.iconSmall} color={fg} /> : null}
    </>
  );
  const s = [
    styles.chip,
    { backgroundColor: bg },
    glass ? { borderWidth: 1, borderColor: colors.ln } : null,
    style,
  ];
  if (onPress) {
    return (
      <PressableScale onPress={onPress} accessibilityLabel={label} style={[s, styles.touch]}>
        {body}
      </PressableScale>
    );
  }
  return <View style={s}>{body}</View>;
}

/** .seg — сегментований перемикач у склі. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  style,
}: {
  value: T;
  options: { value: T; label: string; icon?: IconName }[];
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.seg, { backgroundColor: colors.sf, borderColor: colors.ln }, style]}>
      {options.map((o) => {
        const on = o.value === value;
        const fg = on ? colors.bg : colors.tm;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            style={[
              styles.segBtn,
              on && { backgroundColor: colors.t, boxShadow: `0 0 16px ${colors.glow}` },
            ]}>
            {o.icon ? <Icon name={o.icon} size={size.iconSmall} color={fg} /> : null}
            <AppText weight="bold" size={fontSize.seg} color={fg}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** .tg — перемикач 54×32. */
export function Toggle({
  value,
  onChange,
  label,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  const { colors } = useTheme();
  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: withTiming(value ? 22 : 0, { duration: 300 }) }],
  }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      onPress={() => onChange(!value)}
      hitSlop={6}
      style={[styles.tg, { backgroundColor: value ? colors.ac : colors.pl }]}>
      <Animated.View style={[styles.knob, knob]} />
    </Pressable>
  );
}

/** .stp — степер «− +» (кнопки 40×40). */
export function Stepper({
  onMinus,
  onPlus,
  lessLabel,
  moreLabel,
}: {
  onMinus: () => void;
  onPlus: () => void;
  lessLabel: string;
  moreLabel: string;
}) {
  const { colors } = useTheme();
  const btn = [styles.stpBtn, { borderColor: colors.ln, backgroundColor: colors.sf }];
  return (
    <View style={styles.stp}>
      <PressableScale accessibilityLabel={lessLabel} onPress={onMinus} style={btn}>
        <Icon name="minus" size={size.iconSmall} color={colors.t} />
      </PressableScale>
      <PressableScale accessibilityLabel={moreLabel} onPress={onPlus} style={btn}>
        <Icon name="plus" size={size.iconSmall} color={colors.t} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  ib: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  btnWrap: { flex: 1 },
  btnInner: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  tile: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    alignSelf: 'center',
  },
  pillSmall: { paddingVertical: 4, paddingHorizontal: 7, alignSelf: 'flex-start' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.chip,
  },
  touch: { minHeight: 36 },
  seg: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: radius.seg, borderWidth: 1 },
  segBtn: {
    flex: 1,
    height: size.seg,
    borderRadius: radius.segButton,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tg: {
    width: size.toggle.w,
    height: size.toggle.h,
    borderRadius: radius.toggle,
    padding: 4,
    marginLeft: 'auto',
  },
  knob: { width: size.toggle.knob, height: size.toggle.knob, borderRadius: 12, backgroundColor: fixed.white },
  stp: { flexDirection: 'row', alignItems: 'center', gap: 12, marginLeft: 'auto' },
  stpBtn: {
    width: size.stepper,
    height: size.stepper,
    borderRadius: radius.stepper,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
