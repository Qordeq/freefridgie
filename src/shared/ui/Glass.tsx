import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, useTheme } from '@/shared/theme';

type Props = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** .bl — backdrop-filter: blur(18px). На Android — напівпрозорий фон без розмиття (найближчий нативний варіант). */
  blur?: boolean;
  /** Перекрити фон (напр. --bar для панелей). */
  background?: string;
  testID?: string;
};

/** .gl — «скляна» картка: фон --sf, рамка 1px --ln, радіус 18. */
export function Glass({ children, style, blur, background, testID }: Props) {
  const { colors, isLight } = useTheme();
  return (
    <View
      testID={testID}
      style={[
        styles.base,
        { backgroundColor: background ?? colors.sf, borderColor: colors.ln },
        blur && styles.clip,
        style,
      ]}>
      {blur && Platform.OS === 'ios' ? (
        <BlurView intensity={40} tint={isLight ? 'light' : 'dark'} style={StyleSheet.absoluteFill} />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: 1, borderRadius: radius.glass },
  clip: { overflow: 'hidden' },
});
