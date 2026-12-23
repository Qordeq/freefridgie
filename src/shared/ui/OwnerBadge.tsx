import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { fontSize, ownerColors } from '@/shared/theme';

import { AppText } from './AppText';

/** Кольорова мітка власника у спільному холодильнику: «Я» або перша літера імені. */
export function OwnerBadge({ mine, name, color }: { mine: boolean; name: string | null; color: string }) {
  const { t, i18n } = useTranslation();
  const letter = [...(name?.trim() ?? '')][0]?.toLocaleUpperCase(i18n.language) ?? '?';
  return (
    <View
      style={[styles.badge, { backgroundColor: color }]}
      accessible
      accessibilityLabel={mine ? t('owners.mine') : (name ?? t('owners.former'))}
      testID={mine ? 'owner-mine' : 'owner-other'}>
      <AppText weight="extrabold" size={fontSize.pill} color={ownerColors.text}>
        {mine ? t('owners.me') : letter}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
