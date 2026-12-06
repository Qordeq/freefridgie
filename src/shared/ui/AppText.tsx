import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { fonts, fontSize, lineHeight, normalLineHeight, useTheme, type FontWeightName } from '@/shared/theme';

type Variant = 'body' | 'h1' | 'muted' | 'bold';

type Props = TextProps & {
  variant?: Variant;
  weight?: FontWeightName;
  size?: number;
  color?: string;
};

/**
 * Текст із шрифтом Manrope. fontWeight у RN з кастомними шрифтами ненадійний,
 * тому вага задається вибором файлу шрифту (див. tokens.fonts).
 */
export function AppText({ variant = 'body', weight, size, color, style, ...rest }: Props) {
  const { colors } = useTheme();
  const v = VARIANTS[variant];
  const w = weight ?? v.weight;
  const fs = size ?? v.size;
  const base: TextStyle = {
    lineHeight: variant === 'h1' ? fs * lineHeight.h1 : normalLineHeight(fs),
    fontFamily: fonts[w],
    fontSize: fs,
    color: color ?? (variant === 'muted' ? colors.tm : colors.t),
  };
  return <Text {...rest} style={[base, style]} maxFontSizeMultiplier={1.4} />;
}

const VARIANTS: Record<Variant, { weight: FontWeightName; size: number }> = {
  body: { weight: 'regular', size: fontSize.base },
  h1: { weight: 'extrabold', size: fontSize.h1 },
  muted: { weight: 'regular', size: fontSize.muted },
  bold: { weight: 'bold', size: fontSize.base },
};

export const textStyles = StyleSheet.create({
  center: { textAlign: 'center' },
});
