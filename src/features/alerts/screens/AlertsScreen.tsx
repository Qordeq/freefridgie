import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import {
  needsAttention,
  ProductRow,
  useActiveProducts,
  useProductView,
  type Product,
  type ProductView,
} from '@/entities/product';
import { fitShelf, useFridgeLayout } from '@/entities/fridge';
import { useToday } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { EmptyState, HeaderRow, Icon, Loader, Screen, ScreenTitle } from '@/shared/ui';

/**
 * «Сповіщення» (дизайн: isAlerts) — рішення 2: обчислюваний список своїх продуктів,
 * що прострочені або псуються протягом 3 днів; тап → екран продукту.
 */
export function AlertsScreen() {
  const { t } = useTranslation();
  const today = useToday();
  const toView = useProductView();
  const { products, loaded } = useActiveProducts();

  const alerts = products
    .map((p) => ({ product: p, view: toView(p, today) }))
    .filter(({ view }) => needsAttention(view.days))
    .sort((a, b) => (a.view.days ?? 0) - (b.view.days ?? 0));

  return (
    <Screen testID="alerts-screen">
      <HeaderRow>
        <ScreenTitle icon="bell" title={t('alerts.title')} />
        <SwingingBell />
      </HeaderRow>
      {!loaded ? (
        <Loader label={t('alerts.title')} />
      ) : alerts.length === 0 ? (
        <EmptyState icon="leaf" title={t('alerts.empty')} />
      ) : (
        <ScrollView
          style={styles.sc}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}>
          {alerts.map(({ product, view }, i) => (
            <AlertRow key={product.id} product={product} view={view} index={i} />
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

function AlertRow({ product, view, index }: { product: Product; view: ProductView; index: number }) {
  const { t } = useTranslation();
  const layout = useFridgeLayout();
  const d = view.days ?? 0;
  const title =
    d < 0
      ? t('alerts.expired', { name: product.name })
      : d === 0
        ? t('alerts.expiresToday', { name: product.name })
        : d === 1
          ? t('alerts.expiresTomorrow', { name: product.name })
          : t('alerts.expiresIn', { name: product.name, count: d });
  return (
    <ProductRow
      view={view}
      title={title}
      subtitle={t(`shelves.${fitShelf(product.shelf, layout)}`)}
      alert
      index={index}
      onPress={() => router.push({ pathname: '/product/[id]', params: { id: product.id } })}
      testID={`alert-${product.id}`}
    />
  );
}

/** @keyframes sw{25%{rotate(14deg)}75%{rotate(-14deg)}} 1.2s × 3, transform-origin: верх. */
function SwingingBell() {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const r = useSharedValue(0);

  useFocusEffect(
    useCallback(() => {
      if (reduce) return;
      const q = 300;
      const ease = Easing.inOut(Easing.ease);
      r.set(
        withRepeat(
          withSequence(
            withTiming(14, { duration: q, easing: ease }),
            withTiming(-14, { duration: q * 2, easing: ease }),
            withTiming(0, { duration: q, easing: ease }),
          ),
          3,
          false,
        ),
      );
    }, [r, reduce]),
  );

  // обертання навколо верхньої точки: зсув → поворот → зворотний зсув
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: -15 }, { rotate: `${r.value}deg` }, { translateY: 15 }],
  }));

  return (
    <Animated.View style={anim}>
      <Icon name="bell" size={30} color={colors.wa} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sc: { flex: 1 },
  list: { gap: 8 },
});
