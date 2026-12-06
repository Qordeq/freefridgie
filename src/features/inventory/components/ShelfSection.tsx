import type { ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  ScrollView,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { ProductCard, type Product, type ProductView, type Shelf } from '@/entities/product';
import { fixed, fontSize, radius, size, space, useTheme } from '@/shared/theme';
import { AppText, Icon, PressableScale } from '@/shared/ui';

import type { ShelfDrag } from '../hooks/useShelfDrag';

export type ShelfItem = { product: Product; view: ProductView };

/**
 * Полиця: заголовок .shh (іконка, назва, кількість, «+ Чужий»), горизонтальний ряд .rw
 * з картками і «планка» .pl з тінню.
 */
export function ShelfSection({
  shelf,
  freezer,
  items,
  newId,
  drag,
  sectionRef,
  onOpen,
  onAddForeign,
}: {
  shelf: Shelf;
  freezer: boolean;
  items: ShelfItem[];
  newId: string | null;
  drag: ShelfDrag;
  sectionRef: (v: ComponentRef<typeof View> | null) => void;
  onOpen: (id: string) => void;
  onAddForeign: (shelf: Shelf) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { hover } = drag;
  const tint = colors.tint;
  // .rw.ov — полиця під пальцем під час перетягування
  const over = useAnimatedStyle(() => ({
    backgroundColor: withTiming(hover.value === shelf ? tint : fixed.transparent, { duration: 150 }),
  }));
  const name = t(`shelves.${shelf}`);

  return (
    <View ref={sectionRef} style={styles.section} testID={`shelf-${shelf}`}>
      <View style={styles.shh}>
        <Icon name={freezer ? 'snow' : 'box'} size={20} color={colors.ac} />
        <AppText weight="extrabold" size={fontSize.shelfHead} color={colors.tm} accessibilityRole="header">
          {name}
        </AppText>
        <AppText weight="extrabold" size={fontSize.pill} color={colors.tm} style={styles.count}>
          {items.length}
        </AppText>
        <PressableScale
          onPress={() => onAddForeign(shelf)}
          accessibilityLabel={`${t('inventory.notMine')}: ${name}`}
          style={[styles.fgb, { borderColor: colors.pl }]}>
          <Icon name="plus" size={size.iconSmall} color={colors.t} />
          <AppText weight="bold" size={fontSize.pill}>
            {t('inventory.notMine')}
          </AppText>
        </PressableScale>
      </View>
      <Animated.View style={[styles.rw, over]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEnabled={drag.draggingId === null}
          contentContainerStyle={styles.rwContent}>
          {items.map((it, i) => (
            <DraggableCard
              key={it.product.id}
              item={it}
              index={i}
              isNew={it.product.id === newId}
              drag={drag}
              onOpen={onOpen}
            />
          ))}
        </ScrollView>
      </Animated.View>
      <View style={[styles.pl, { backgroundColor: colors.pl }]} />
    </View>
  );
}

const LONG_PRESS_MS = 350;

function DraggableCard({
  item,
  index,
  isNew,
  drag,
  onOpen,
}: {
  item: ShelfItem;
  index: number;
  isNew: boolean;
  drag: ShelfDrag;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  const id = item.product.id;
  const { x, y, originX, originY, zones, hover, begin, end } = drag;

  const pan = usePanGesture({
    activateAfterLongPress: LONG_PRESS_MS,
    onActivate: (e) => {
      'worklet';
      x.set(e.absoluteX - e.x - originX.value);
      y.set(e.absoluteY - e.y - originY.value);
      scheduleOnRN(begin, id);
    },
    onUpdate: (e) => {
      'worklet';
      x.set(x.value + e.changeX);
      y.set(y.value + e.changeY);
      let h: Shelf | null = null;
      for (const z of zones.value) if (e.absoluteY >= z.y0 && e.absoluteY <= z.y1) h = z.shelf;
      hover.set(h);
    },
    onDeactivate: (e) => {
      'worklet';
      scheduleOnRN(end, id, e.canceled ? null : hover.value);
    },
  });
  const tap = useTapGesture({
    onActivate: () => {
      'worklet';
      scheduleOnRN(onOpen, id);
    },
  });
  const gesture = useCompetingGestures(pan, tap);
  const v = item.view;

  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={`${v.name}, ${v.label}`}
        accessibilityHint={t('inventory.dragHint')}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => onOpen(id)}
        style={drag.draggingId === id ? styles.ghost : null}>
        <ProductCard view={v} isNew={isNew} index={index} />
      </View>
    </GestureDetector>
  );
}

/** «Літаюча» копія картки під пальцем. */
export function DragOverlay({ drag, item }: { drag: ShelfDrag; item: ShelfItem | null }) {
  const { x, y } = drag;
  const st = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: 1.06 }],
  }));
  if (!item) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.overlay, st]}>
      <ProductCard view={item.view} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  section: { flexShrink: 0 },
  shh: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  count: { marginLeft: 'auto' },
  // .ch.fgb
  fgb: {
    marginLeft: 8,
    minHeight: 36,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  rw: { marginTop: 6, marginHorizontal: -space.screenX, borderRadius: 16 },
  rwContent: { paddingTop: 6, paddingHorizontal: space.screenX, gap: space.shelfRowGap },
  // .pl — планка полиці з тінню
  pl: {
    height: size.plank,
    borderRadius: radius.plank,
    marginTop: -1,
    boxShadow: `0 8px 14px -6px ${fixed.shelfShadow}`,
  },
  ghost: { opacity: 0.3 },
  overlay: { position: 'absolute', left: 0, top: 0, zIndex: 10, opacity: 0.95 },
});
