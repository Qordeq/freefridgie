import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { Keyframe, useReducedMotion } from 'react-native-reanimated';

import type { Recipe } from '@/entities/recipe';
import { motion, radius, useTheme } from '@/shared/theme';
import { AppText, Chip, IconButton, PressableScale } from '@/shared/ui';

import type { RecipeView } from '../hooks/useRecipeView';
import { RecipeBackground } from './RecipeBackground';

/** Колір «збереженого» серця з дизайну (hc/hf). */
export const HEART = '#FF8FA3';
const HEART_SIZE = 44;
const PAD = 14;

/** У вебі (перегляд під час розробки) Reanimated лишає після Keyframe position:absolute. */
const NO_ENTERING = Platform.OS === 'web';

// @keyframes in .5s, animation-delay j*.06s
const cardIn = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 14 }, { scale: 0.98 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
}).duration(motion.itemIn);

/** .rc — картка рецепта (дизайн: isRecipes). Тап на картку → екран рецепта (доповнення). */
export function RecipeCard({
  recipe,
  view,
  index,
  favorite,
  onToggleFavorite,
  onPress,
}: {
  recipe: Recipe;
  view: RecipeView;
  index: number;
  favorite: boolean;
  onToggleFavorite: () => void;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  return (
    <Animated.View
      entering={reduce || NO_ENTERING ? undefined : cardIn.delay(index * motion.stagger)}
      testID={`recipe-card-${recipe.id}`}>
      <PressableScale
        onPress={onPress}
        scaleTo={0.98}
        accessibilityLabel={`${recipe.title}. ${view.minutes}. ${view.status.label}`}
        style={[styles.rc, { borderColor: colors.ln }]}>
        <RecipeBackground art={view.art} />
        <View style={styles.rz} pointerEvents="none">
          <View style={styles.hd}>
            <AppText weight="extrabold" size={18} style={styles.flex}>
              {recipe.title}
            </AppText>
            {/* Місце під ♥: сама кнопка лежить поверх картки (у вебі <button> не можна вкладати). */}
            <View style={styles.heartSpace} />
          </View>
          <View style={styles.hs}>
            <Chip glass icon="clock" label={view.minutes} />
            <Chip tone={view.status.complete ? 'pk' : 'py'} label={view.status.label} />
            {view.rescue ? <Chip tone="py" icon="alert" label={view.rescue} /> : null}
            {view.ingredients
              .filter((g) => view.rescueId === null || g.productId !== view.rescueId)
              .map((g) => (
                <Chip
                  key={g.key}
                  tone={g.have ? 'pk' : 'py'}
                  icon={g.glyph}
                  label={g.name}
                  trailingIcon={g.have ? 'check' : 'plus'}
                />
              ))}
          </View>
        </View>
      </PressableScale>
      <View style={styles.heart}>
        <IconButton
          icon="heart"
          size={HEART_SIZE}
          label={t('recipes.save')}
          color={favorite ? HEART : colors.t}
          fill={favorite ? HEART : 'none'}
          selected={favorite}
          onPress={onToggleFavorite}
          testID={`recipe-fav-${recipe.id}`}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  rc: {
    overflow: 'hidden',
    borderRadius: radius.recipe,
    borderWidth: 1,
    padding: PAD,
    minHeight: 130,
  },
  rz: { gap: 10 },
  hd: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  hs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  flex: { flex: 1 },
  heartSpace: { width: HEART_SIZE, height: HEART_SIZE },
  heart: { position: 'absolute', top: PAD, right: PAD },
});
