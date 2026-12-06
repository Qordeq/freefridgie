import { StyleSheet, View } from 'react-native';

import { fontSize, radius } from '@/shared/theme';
import { AppText, Icon, useToneColors, type IconName, type Tone } from '@/shared/ui';

/**
 * .st — плитка статистики. Відтворено так, як дизайн РЕНДЕРИТЬСЯ:
 * рантайм прототипу обгортає число в <span>, і правило `.st span {font-size:12px}`
 * робить його 12px/700, на базовій лінії 28px-рядка (тобто внизу поруч з іконкою 28).
 */
export function StatTile({
  tone,
  icon,
  value,
  label,
}: {
  tone: Tone;
  icon: IconName;
  value: number;
  label: string;
}) {
  const c = useToneColors(tone);
  return (
    <View style={[styles.st, { backgroundColor: c.bg }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={styles.top}>
        <Icon name={icon} size={28} color={c.fg} />
        <AppText weight="bold" size={fontSize.pill} color={c.fg} style={styles.value}>
          {value}
        </AppText>
      </View>
      <AppText weight="bold" size={fontSize.pill} color={c.fg} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  st: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.stat,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  // рядок 28px-шрифту з line-height 30.8 → висота 30.8, іконка по центру
  top: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 30.8, paddingBottom: 1.4 },
  value: { lineHeight: 16.4 },
});
