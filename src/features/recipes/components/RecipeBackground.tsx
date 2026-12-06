import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/shared/theme';

import type { RecipeArt } from '../model/recipeArt';

/**
 * .rbg + .rsc: стіл, тарілка (#F2EDE4 з ободком #CDC5B8) і «їжа» — кола radial-gradient,
 * розмиті на 3px (тут — м'який край градієнта), зверху затемнення --sc.
 */
export function RecipeBackground({ art }: { art: RecipeArt }) {
  const { colors } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [c0, c1, c2] = art.food;
  // Порядок як у CSS (перший шар — зверху); малюємо знизу вгору.
  const food = [
    { cx: '70%', cy: '62%', r: 12, c: c2 },
    { cx: '88%', cy: '36%', r: 11, c: c0 },
    { cx: '78%', cy: '52%', r: 12, c: c2 },
    { cx: '86%', cy: '60%', r: 16, c: c1 },
    { cx: '72%', cy: '38%', r: 14, c: c0 },
  ];
  const colorsUsed = [...new Set(art.food)];
  const grad = (c: string) => `${id}f${colorsUsed.indexOf(c)}`;
  return (
    <View style={styles.fill} pointerEvents="none">
      <View style={styles.rbg}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id={`${id}plate`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#F2EDE4" />
              <Stop offset="0.8" stopColor="#F2EDE4" />
              <Stop offset="0.84" stopColor="#CDC5B8" />
              <Stop offset="0.88" stopColor="#CDC5B8" stopOpacity="0" />
              <Stop offset="1" stopColor="#CDC5B8" stopOpacity="0" />
            </RadialGradient>
            {colorsUsed.map((c) => (
              <RadialGradient key={c} id={grad(c)} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={c} />
                <Stop offset="0.82" stopColor={c} />
                <Stop offset="1" stopColor={c} stopOpacity="0" />
              </RadialGradient>
            ))}
          </Defs>
          <Rect width="100%" height="100%" fill={art.table} />
          <Circle cx="80%" cy="50%" r={70} fill={`url(#${id}plate)`} />
          {food.map((f, i) => (
            <Circle key={i} cx={f.cx} cy={f.cy} r={f.r + 2} fill={`url(#${grad(f.c)})`} />
          ))}
        </Svg>
      </View>
      <View style={[styles.fill, { backgroundColor: colors.sc }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: StyleSheet.absoluteFill,
  rbg: { position: 'absolute', top: -10, left: -10, right: -10, bottom: -10 },
});
