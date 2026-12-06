import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';

import {
  getProductRepository,
  useActiveProducts,
  useProductView,
  zoneOfShelf,
  type Owner,
  type Shelf,
  type Zone,
} from '@/entities/product';
import { fitShelf, useFridgeLayout, useShelves } from '@/entities/fridge';
import { FridgeSwitcher } from '@/features/fridges';
import { useToday } from '@/shared/lib';
import { fontSize, size, space, useTheme } from '@/shared/theme';
import {
  AppText,
  Chip,
  EmptyState,
  HeaderRow,
  Icon,
  Loader,
  PressableScale,
  Screen,
  ScreenTitle,
  Segmented,
  toast,
} from '@/shared/ui';

import { AdvicePanel } from '../components/AdvicePanel';
import { ForeignSheet } from '../components/ForeignSheet';
import { InventorySearch } from '../components/InventorySearch';
import { DragOverlay, ShelfSection, type ShelfItem } from '../components/ShelfSection';
import { StatTile } from '../components/StatTile';
import { useMoveProduct } from '../hooks/useMoveProduct';
import { useShelfDrag } from '../hooks/useShelfDrag';
import { useInventoryUi } from '../model/inventoryUiStore';

const NEW_HIGHLIGHT_MS = 3500;

/**
 * Головна «Продукти» (дизайн: isFridge): статистика, перемикач Холодильник/Морозилка,
 * полиці з картками (перетягування між полицями), «Чужий» продукт, порада про краще місце.
 * Доповнення: пошук (кнопка в шапці), порожній стан.
 */
export function InventoryScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const today = useToday();
  const { products, loaded } = useActiveProducts();
  const toView = useProductView();
  const { zone, setZone, newId, clearNew, showAdded } = useInventoryUi();
  const layout = useFridgeLayout();
  const zoneShelves = useShelves();
  const [searchOpen, setSearchOpen] = useState(false);
  const [foreignShelf, setForeignShelf] = useState<Shelf | null>(null);
  const mover = useMoveProduct();

  const all: ShelfItem[] = products.map((p) => ({ product: p, view: toView(p, today) }));
  const mine = all.filter((i) => !i.product.isForeign);
  const counts = {
    total: all.length,
    expired: mine.filter((i) => i.view.days !== null && i.view.days < 0).length,
    soon: mine.filter((i) => i.view.days !== null && i.view.days >= 0 && i.view.days <= 3).length,
    fresh: mine.filter((i) => i.view.days !== null && i.view.days > 3).length,
    fridge: all.filter((i) => i.product.zone === 'fridge').length,
    freezer: all.filter((i) => i.product.zone === 'freezer').length,
  };

  const { rootRef, registerSection, drag } = useShelfDrag((id, shelf) => {
    const p = products.find((x) => x.id === id);
    if (p) mover.move(p, shelf);
  });
  const dragged = all.find((i) => i.product.id === drag.draggingId) ?? null;

  useEffect(() => {
    if (!newId) return;
    const tm = setTimeout(clearNew, NEW_HIGHLIGHT_MS);
    return () => clearTimeout(tm);
  }, [newId, clearNew]);

  const open = (id: string) => router.push({ pathname: '/product/[id]', params: { id } });

  const addForeign = (owner: Owner) => {
    if (!foreignShelf) return;
    const p = getProductRepository().add({
      name: t('foreign.title'),
      expiresOn: null,
      isForeign: true,
      owner,
      shelf: foreignShelf,
      zone: zoneOfShelf(foreignShelf),
    });
    setForeignShelf(null);
    showAdded(p.id, p.zone);
    toast(t('product.added', { name: t('foreign.title') }));
  };

  // Полиці з розкладки відкритого холодильника; продукти з прибраних полиць — на найближчій.
  const shelves = zoneShelves[zone];

  return (
    <Screen testID="inventory-screen">
      <HeaderRow>
        <ScreenTitle icon="fridge" title={t('inventory.title')} />
        <View style={styles.headRight}>
          <PressableScale
            testID="inventory-search-toggle"
            hitSlop={8}
            onPress={() => setSearchOpen((v) => !v)}
            accessibilityLabel={searchOpen ? t('inventory.searchClose') : t('inventory.searchOpen')}
            style={[styles.iconChip, { backgroundColor: colors.sf, borderColor: colors.ln }]}>
            <Icon name={searchOpen ? 'x' : 'search'} size={size.iconSmall} color={colors.t} />
          </PressableScale>
          <PressableScale
            testID="inventory-shopping"
            hitSlop={8}
            onPress={() => router.push('/shopping')}
            accessibilityLabel={t('settings.shopping')}
            style={[styles.iconChip, { backgroundColor: colors.sf, borderColor: colors.ln }]}>
            <Icon name="cart" size={size.iconSmall} color={colors.t} />
          </PressableScale>
          <View accessible accessibilityLabel={t('inventory.total', { count: counts.total })}>
            <Chip glass icon="box" label={String(counts.total)} />
          </View>
        </View>
      </HeaderRow>
      <View style={styles.switcher}>
        <FridgeSwitcher />
      </View>

      {searchOpen ? (
        <InventorySearch items={all} onOpen={open} />
      ) : (
        <>
          <View style={styles.stats}>
            <StatTile tone="pr" icon="alert" value={counts.expired} label={t('inventory.statExpired')} />
            <StatTile tone="py" icon="clock" value={counts.soon} label={t('inventory.statSoon')} />
            <StatTile tone="pk" icon="leaf" value={counts.fresh} label={t('inventory.statFresh')} />
          </View>
          <Segmented<Zone>
            value={zone}
            onChange={setZone}
            options={[
              { value: 'fridge', label: `${t('inventory.fridge')} ${counts.fridge}`, icon: 'fridge' },
              { value: 'freezer', label: `${t('inventory.freezer')} ${counts.freezer}`, icon: 'snow' },
            ]}
          />
          {!loaded ? (
            <Loader label={t('inventory.title')} />
          ) : counts.total === 0 ? (
            <EmptyState
              icon="cam"
              title={t('inventory.emptyTitle')}
              text={t('inventory.emptyText')}
              action={{ label: t('tabs.addPhoto'), icon: 'cam', onPress: () => router.push('/add/camera') }}
              secondary={{
                label: t('inventory.manual'),
                icon: 'tag',
                onPress: () => router.push('/add/manual'),
              }}
            />
          ) : (
            <>
              <View style={styles.dh}>
                <Icon name="pin" size={size.iconSmall} color={colors.tm} />
                <AppText weight="semibold" size={fontSize.pill} color={colors.tm}>
                  {t('inventory.dragHint')}
                </AppText>
              </View>
              <View ref={rootRef} style={styles.dragRoot} collapsable={false}>
                <ScrollView
                  style={styles.sc}
                  contentContainerStyle={styles.shelves}
                  showsVerticalScrollIndicator={false}
                  scrollEnabled={drag.draggingId === null}>
                  {shelves.map((shelf) => (
                    <ShelfSection
                      key={shelf}
                      shelf={shelf}
                      freezer={zone === 'freezer'}
                      items={all.filter((i) => fitShelf(i.product.shelf, layout) === shelf)}
                      newId={newId}
                      drag={drag}
                      sectionRef={registerSection(shelf)}
                      onOpen={open}
                      onAddForeign={setForeignShelf}
                    />
                  ))}
                </ScrollView>
                <DragOverlay drag={drag} item={dragged} />
              </View>
            </>
          )}
        </>
      )}

      <ForeignSheet
        visible={foreignShelf !== null}
        onClose={() => setForeignShelf(null)}
        onAdd={addForeign}
      />
      {mover.advice ? (
        <AdvicePanel advice={mover.advice} onAccept={mover.accept} onDismiss={mover.dismiss} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switcher: { flexDirection: 'row' },
  // кнопка пошуку в стилі .ch.gl (лише іконка), зона дотику збільшена hitSlop-ом
  iconChip: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stats: { flexDirection: 'row', gap: 8 },
  dh: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dragRoot: { flex: 1 },
  sc: { flex: 1 },
  shelves: { gap: space.shelfGap },
});
