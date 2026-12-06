import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { fonts, fontSize, radius, size, useTheme } from '@/shared/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

/** .srch — поле пошуку 48px з іконкою зліва; у фокусі рамка --ac + світіння. */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  autoFocus,
  testID,
  icon = 'search',
  onSubmit,
  secure,
  keyboardType,
  autoCapitalize,
  maxLength,
  autoComplete,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  autoFocus?: boolean;
  testID?: string;
  /** Іконка зліва (за замовчуванням пошук). */
  icon?: IconName;
  /** Enter на клавіатурі (поле додавання пункту). */
  onSubmit?: (text: string) => void;
  /** Поле пароля. */
  secure?: boolean;
  keyboardType?: 'default' | 'email-address';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  maxLength?: number;
  autoComplete?: 'email' | 'password' | 'new-password' | 'name' | 'off';
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <View style={styles.icon} pointerEvents="none">
        <Icon name={icon} color={colors.tm} />
      </View>
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.tm}
        accessibilityLabel={placeholder}
        autoFocus={autoFocus}
        secureTextEntry={secure}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={secure || keyboardType === 'email-address' ? false : undefined}
        maxLength={maxLength}
        autoComplete={autoComplete}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        returnKeyType={onSubmit ? 'done' : 'search'}
        onSubmitEditing={onSubmit ? (e) => onSubmit(e.nativeEvent.text) : undefined}
        submitBehavior={onSubmit ? 'submit' : undefined}
        style={[
          styles.srch,
          { borderColor: focused ? colors.ac : colors.ln, backgroundColor: colors.sf, color: colors.t },
          focused && { boxShadow: `0 0 14px ${colors.glow}` },
        ]}
      />
    </View>
  );
}

/** .fl — горизонтальний ряд фільтрів (40px, радіус 20; активний — інверсія кольорів). */
export function FilterChips<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.flScroll}
      contentContainerStyle={styles.fl}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.flBtn, { borderColor: colors.ln, backgroundColor: on ? colors.t : colors.sf }]}>
            <AppText weight="bold" size={fontSize.seg} color={on ? colors.bg : colors.t}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative' },
  icon: { position: 'absolute', left: 14, top: 12, zIndex: 1 },
  srch: {
    height: size.search,
    borderRadius: radius.search,
    borderWidth: 1,
    paddingLeft: 46,
    paddingRight: 16,
    fontFamily: fonts.semibold,
    fontSize: fontSize.search,
  },
  flScroll: { flexGrow: 0, flexShrink: 0 },
  fl: { gap: 8 },
  flBtn: {
    height: size.filter,
    paddingHorizontal: 14,
    borderRadius: radius.filter,
    borderWidth: 1,
    justifyContent: 'center',
  },
});
