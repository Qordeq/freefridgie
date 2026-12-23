import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { Recipe } from '@/entities/recipe';
import { useToday } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  AppText,
  Button,
  Chip,
  EmptyState,
  ErrorState,
  FilterChips,
  Icon,
  Loader,
  Screen,
  ScreenTitle,
  SearchField,
  toast,
} from '@/shared/ui';

import { RecipeCard } from '../components/RecipeCard';
import { useRecipes, type RecipesStatus } from '../hooks/useRecipes';
import { useRecipeProducts } from '../hooks/useRecipeProducts';
import { useRecipeView } from '../hooks/useRecipeView';
import { useFavorites } from '../model/favoritesStore';
import { arrangeRecipes, RECIPE_FILTERS, type RecipeFilter } from '../model/recipeList';
import { failureOf, type RecipeFailure } from '../services/recipeProvider';

/**
 * «Що приготувати» (дизайн: isRecipes). Стани (немає продуктів, завантаження, offline, ліміт,
 * помилка), «Рятує», «Інші варіанти» й ♥ — доповнення за SPEC §10.
 */
export function RecipesScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<RecipeFilter>('all');
  const { status, retry, more, moreLoading } = useRecipes(useIsFocused());
  const favorites = useFavorites((s) => s.items);
  const toggleFavorite = useFavorites((s) => s.toggle);
  const { products } = useRecipeProducts();
  const today = useToday();
  const viewOf = useRecipeView(products, today);

  const fetched = status.kind === 'ready' ? status.recipes : [];
  const list = arrangeRecipes({ recipes: fetched, favorites, filter, query: q, focus });
  const favIds = new Set(favorites.map((r) => r.id));
  const hasAny = fetched.length + favorites.length > 0;

  const open = (r: Recipe) => router.push({ pathname: '/recipe/[id]', params: { id: r.id } });
  const askMore = () =>
    more(fetched)
      .then((next) => {
        if (next.length === 0) toast(t('recipes.noMore'));
      })
      .catch((e: unknown) => toast(failureText(failureOf(e), t), { icon: 'alert', tone: 'er' }));

  return (
    <Screen testID="recipes-screen">
      <ScreenTitle icon="chef" title={t('recipes.title')} />
      <SearchField value={q} onChangeText={setQ} placeholder={t('recipes.search')} />
      <FilterChips
        value={filter}
        onChange={setFilter}
        options={RECIPE_FILTERS.map((f) => ({ value: f, label: t(`recipes.filters.${f}`) }))}
      />
      <ScrollView
        style={styles.sc}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {status.kind === 'ready' && status.saved ? (
          <SavedNote updating={status.updating} failure={status.failure} onRetry={retry} />
        ) : null}
        {list.map((r, i) => (
          <RecipeCard
            key={r.id}
            recipe={r}
            view={viewOf(r)}
            index={i}
            favorite={favIds.has(r.id)}
            onToggleFavorite={() => toggleFavorite(r)}
            onPress={() => open(r)}
          />
        ))}
        {hasAny && list.length === 0 ? (
          <AppText variant="muted" style={styles.empty}>
            {t('recipes.nothingFound')}
          </AppText>
        ) : null}
        {status.kind === 'ready' && !status.saved && status.recipes.length === 0 ? (
          <AppText variant="muted" style={styles.empty}>
            {t('recipes.none')}
          </AppText>
        ) : null}
        <StateBlock status={status} onRetry={retry} compact={favorites.length > 0} />
        {status.kind === 'ready' && !status.saved ? (
          <Button
            ghost
            icon="spark"
            label={moreLoading ? t('recipes.moreLoading') : t('recipes.more')}
            disabled={moreLoading}
            onPress={() => void askMore()}
            style={styles.button}
            testID="recipes-more"
          />
        ) : null}
      </ScrollView>
      <View style={styles.source}>
        <Icon name="globe" size={16} color={colors.tm} />
        <AppText variant="muted">{t('recipes.source')}</AppText>
      </View>
    </Screen>
  );
}

type T = ReturnType<typeof useTranslation>['t'];

function failureText(kind: RecipeFailure, t: T): string {
  switch (kind) {
    case 'limit':
      return t('recipes.limit');
    case 'network':
      return t('recipes.offline');
    case 'unavailable':
      return t('recipes.unavailable');
    case 'busy':
      return t('recipes.busy');
    default:
      return t('recipes.failed');
  }
}

/** Над рецептами попереднього складу: нові ще підбираються або чому їх немає. */
function SavedNote({
  updating,
  failure,
  onRetry,
}: {
  updating: boolean;
  failure: RecipeFailure | null;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const canRetry = failure !== null && failure !== 'limit' && failure !== 'unavailable';
  return (
    <View style={styles.saved} testID="recipes-saved">
      <View style={styles.savedChip}>
        <Chip glass icon="heart" label={t('recipes.saved')} />
      </View>
      <AppText variant="muted">
        {updating || !failure ? t('recipes.updating') : failureText(failure, t)}
      </AppText>
      {canRetry ? (
        <Button
          ghost
          height={44}
          label={t('recipes.retry')}
          onPress={onRetry}
          style={styles.button}
          testID="recipes-retry"
        />
      ) : null}
    </View>
  );
}

/** Стан під списком: порожньо, завантаження, offline, ліміт, помилка. */
function StateBlock({
  status,
  onRetry,
  compact,
}: {
  status: RecipesStatus;
  onRetry: () => void;
  compact: boolean;
}) {
  const { t } = useTranslation();
  const wrap = compact ? styles.compact : styles.state;
  switch (status.kind) {
    case 'needMore':
      return (
        <View style={wrap} testID="recipes-need-more">
          <EmptyState
            icon="chef"
            title={t(status.othersHidden ? 'recipes.needMoreMine' : 'recipes.needMore')}
            action={{
              label: t('recipes.addProducts'),
              icon: 'plus',
              onPress: () => router.push('/add/camera'),
            }}
          />
        </View>
      );
    case 'loading':
      return (
        <View style={wrap}>
          <Loader label={t('recipes.loading')} />
        </View>
      );
    case 'error':
      if (status.failure === 'network') {
        return (
          <View style={wrap} testID="recipes-offline">
            <EmptyState
              icon="globe"
              title={t('recipes.offline')}
              text={t('recipes.offlineHint')}
              action={{ label: t('recipes.retry'), onPress: onRetry }}
            />
          </View>
        );
      }
      if (status.failure === 'unavailable') {
        return (
          <View style={wrap} testID="recipes-unavailable">
            <EmptyState icon="chef" title={t('recipes.unavailable')} text={t('recipes.unavailableHint')} />
          </View>
        );
      }
      return (
        <View style={wrap} testID="recipes-error">
          {status.failure === 'limit' ? (
            <ErrorState title={t('recipes.limit')} />
          ) : (
            <ErrorState
              title={failureText(status.failure, t)}
              retryLabel={t('recipes.retry')}
              onRetry={onRetry}
            />
          )}
        </View>
      );
    default:
      return null;
  }
}

const styles = StyleSheet.create({
  sc: { flex: 1 },
  list: { gap: 10, flexGrow: 1 },
  state: { flex: 1, justifyContent: 'center' },
  compact: { paddingVertical: 20 },
  saved: { gap: 8 },
  savedChip: { flexDirection: 'row' },
  // Button має flex: 1: у колонці він розтягнувся б на вільне місце або стиснувся.
  button: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
  empty: { textAlign: 'center', paddingVertical: 30 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
