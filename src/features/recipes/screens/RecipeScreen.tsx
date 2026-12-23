import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { getProductRepository } from '@/entities/product';
import type { Recipe } from '@/entities/recipe';
import { getShoppingRepository } from '@/features/shopping-list';
import { featureFlags } from '@/shared/config';
import { useToday } from '@/shared/lib';
import { radius, useTheme } from '@/shared/theme';
import {
  AppText,
  Button,
  Chip,
  EmptyState,
  Glass,
  HeaderRow,
  Icon,
  IconButton,
  Screen,
  toast,
} from '@/shared/ui';

import { CookedSheet } from '../components/CookedSheet';
import { HEART } from '../components/RecipeCard';
import { RecipeBackground } from '../components/RecipeBackground';
import { useRecipe } from '../hooks/useRecipe';
import { useRecipeProducts } from '../hooks/useRecipeProducts';
import { useRecipeView } from '../hooks/useRecipeView';
import { useFavorites, useIsFavorite } from '../model/favoritesStore';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/recipes'));

/** Екран рецепта (SPEC §6 recipe/[id]) — доповнення в стилі картки .rc і екрана продукту. */
export function RecipeScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const recipe = useRecipe(id);
  if (!recipe) {
    return (
      <Screen noBar>
        <HeaderRow>
          <IconButton icon="back" label={t('recipe.back')} onPress={goBack} />
        </HeaderRow>
        <EmptyState icon="chef" title={t('recipe.notFound')} />
      </Screen>
    );
  }
  return <RecipeDetail key={recipe.id} recipe={recipe} />;
}

function RecipeDetail({ recipe }: { recipe: Recipe }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { products } = useRecipeProducts();
  const today = useToday();
  const view = useRecipeView(products, today)(recipe);
  const favorite = useIsFavorite(recipe.id);
  const toggleFavorite = useFavorites((s) => s.toggle);
  const [cooking, setCooking] = useState(false);

  const have = view.ingredients.filter((i) => i.have);
  const missing = view.ingredients.filter((i) => !i.have);

  const cooked = (ids: string[]) => {
    setCooking(false);
    const n = getProductRepository().markConsumed(ids);
    toast(t('recipe.cookedToast', { count: n }), { icon: 'check' });
    goBack();
  };

  // «Додати відсутнє до списку покупок» (SPEC §10.3): без дублікатів уже некуплених пунктів.
  const addMissing = () => {
    const n = getShoppingRepository().addMany(missing.map((m) => m.name));
    toast(n > 0 ? t('recipe.addedToList', { count: n }) : t('recipe.alreadyInList'), { icon: 'cart' });
  };

  return (
    <Screen noBar bottom={20} gap={10} testID="recipe-screen">
      <HeaderRow>
        <IconButton icon="back" label={t('recipe.back')} onPress={goBack} testID="recipe-back" />
        <IconButton
          icon="heart"
          label={t('recipes.save')}
          color={favorite ? HEART : colors.t}
          fill={favorite ? HEART : 'none'}
          selected={favorite}
          onPress={() => toggleFavorite(recipe)}
          testID="recipe-fav"
        />
      </HeaderRow>

      <View style={[styles.hero, { borderColor: colors.ln }]}>
        <RecipeBackground art={view.art} />
        <AppText variant="h1" accessibilityRole="header" style={styles.heroTitle}>
          {recipe.title}
        </AppText>
        <View style={styles.hs}>
          <Chip glass icon="clock" label={view.minutes} />
          <Chip glass icon="user" label={t('recipe.servings', { count: recipe.servings })} />
          <Chip tone={view.status.complete ? 'pk' : 'py'} label={view.status.label} />
          {view.rescue ? <Chip tone="py" icon="alert" label={view.rescue} /> : null}
        </View>
      </View>

      <ScrollView style={styles.sc} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        <Glass style={styles.section}>
          <SectionTitle icon="box" label={t('recipe.ingredients')} />
          {have.length > 0 ? (
            <Group label={t('recipe.have')}>
              {have.map((g) => (
                <Chip key={g.key} tone="pk" icon={g.glyph} label={g.name} trailingIcon="check" />
              ))}
            </Group>
          ) : null}
          {recipe.usesPantry.length > 0 ? (
            <Group label={t('recipe.pantry')}>
              {recipe.usesPantry.map((p) => (
                <Chip key={p} glass label={p} />
              ))}
            </Group>
          ) : null}
          {missing.length > 0 ? (
            <>
              <Group label={t('recipe.missing')}>
                {missing.map((g) => (
                  <Chip key={g.key} tone="py" icon={g.glyph} label={g.name} trailingIcon="plus" />
                ))}
              </Group>
              {featureFlags.shoppingList ? (
                <View style={styles.btns}>
                  <Button
                    ghost
                    icon="cart"
                    height={46}
                    textSize={14}
                    label={t('recipe.addMissing')}
                    onPress={addMissing}
                    testID="recipe-add-missing"
                  />
                </View>
              ) : null}
            </>
          ) : null}
        </Glass>

        <Glass style={styles.section}>
          <SectionTitle icon="chef" label={t('recipe.steps')} />
          {recipe.steps.map((s, i) => (
            <View key={i} style={styles.step}>
              <View style={[styles.num, { backgroundColor: colors.tint }]}>
                <AppText weight="extrabold" size={13} color={colors.tt}>
                  {i + 1}
                </AppText>
              </View>
              <AppText weight="semibold" style={styles.flex}>
                {s}
              </AppText>
            </View>
          ))}
        </Glass>
      </ScrollView>

      <View style={styles.btns}>
        <Button
          label={t('recipe.cooked')}
          icon="check"
          onPress={() => setCooking(true)}
          testID="recipe-cooked"
        />
      </View>

      <CookedSheet visible={cooking} items={have} onClose={() => setCooking(false)} onConfirm={cooked} />
    </Screen>
  );
}

function SectionTitle({ icon, label }: { icon: 'box' | 'chef'; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.head}>
      <Icon name={icon} color={colors.ac} />
      <AppText weight="extrabold">{label}</AppText>
    </View>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <AppText variant="muted" weight="bold">
        {label}
      </AppText>
      <View style={styles.hs}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    overflow: 'hidden',
    borderRadius: radius.recipe,
    borderWidth: 1,
    padding: 14,
    minHeight: 150,
    gap: 10,
    justifyContent: 'flex-end',
  },
  heroTitle: { maxWidth: '70%' },
  hs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sc: { flex: 1 },
  list: { gap: 10 },
  section: { padding: 14, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  group: { gap: 6 },
  step: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  num: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  btns: { flexDirection: 'row', gap: 8 },
});
