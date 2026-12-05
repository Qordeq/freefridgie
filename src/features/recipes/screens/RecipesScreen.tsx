import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { AppText, EmptyState, FilterChips, Icon, Screen, ScreenTitle, SearchField } from '@/shared/ui';

export type RecipeFilter = 'all' | 'breakfast' | 'lunch' | 'dinner' | 'quick' | 'vegetarian' | 'mine';
const FILTERS: RecipeFilter[] = ['all', 'breakfast', 'lunch', 'dinner', 'quick', 'vegetarian', 'mine'];

/**
 * «Що приготувати» (дизайн: isRecipes).
 * Етап 1: шапка, пошук, фільтри, підпис джерела. Генерація рецептів — етап 7.
 */
export function RecipesScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<RecipeFilter>('all');

  return (
    <Screen testID="recipes-screen">
      <ScreenTitle icon="chef" title={t('recipes.title')} />
      <SearchField value={q} onChangeText={setQ} placeholder={t('recipes.search')} />
      <FilterChips
        value={filter}
        onChange={setFilter}
        options={FILTERS.map((f) => ({ value: f, label: t(`recipes.filters.${f}`) }))}
      />
      <View style={styles.flex}>
        <EmptyState icon="chef" title={t('recipes.needMore')} />
      </View>
      <View style={styles.source}>
        <Icon name="globe" size={16} color={colors.tm} />
        <AppText variant="muted">{t('recipes.source')}</AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
