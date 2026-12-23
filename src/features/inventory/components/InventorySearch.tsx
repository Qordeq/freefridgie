import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { fitShelf, useFridgeLayout } from '@/entities/fridge';
import { CATEGORIES, ProductRow, type Category } from '@/entities/product';
import { AppText, FilterChips, SearchField } from '@/shared/ui';

import type { ShelfItem } from './ShelfSection';

type Filter = 'all' | Category;

/**
 * Пошук на Головній (доповнення, SPEC §6: «чи є це вдома?»): поле, чипи категорій
 * і плаский список своїх продуктів за терміном.
 */
export function InventorySearch({ items, onOpen }: { items: ShelfItem[]; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const layout = useFridgeLayout();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const present = new Set(items.map((i) => i.product.category));
  const options: { value: Filter; label: string }[] = [
    { value: 'all', label: t('inventory.all') },
    ...CATEGORIES.filter((c) => present.has(c)).map((c) => ({ value: c, label: t(`categories.${c}`) })),
  ];
  const q = query.trim().toLocaleLowerCase('uk');
  const found = items.filter(
    (i) =>
      (filter === 'all' || i.product.category === filter) &&
      (!q || i.product.name.toLocaleLowerCase('uk').includes(q)),
  );

  return (
    <>
      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder={t('inventory.search')}
        autoFocus
        testID="inventory-search"
      />
      <FilterChips value={filter} options={options} onChange={setFilter} />
      <ScrollView
        style={styles.sc}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {found.length === 0 ? (
          <AppText variant="muted" style={styles.empty}>
            {t('inventory.nothingFound')}
          </AppText>
        ) : (
          found.map((i) => (
            <ProductRow
              key={i.product.id}
              view={i.view}
              subtitle={t(`shelves.${fitShelf(i.product.shelf, layout)}`)}
              onPress={() => onOpen(i.product.id)}
              testID={`search-row-${i.product.id}`}
            />
          ))
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  sc: { flex: 1 },
  list: { gap: 8 },
  empty: { textAlign: 'center', paddingVertical: 30 },
});
