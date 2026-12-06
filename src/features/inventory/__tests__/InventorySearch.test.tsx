import { fireEvent, render, screen } from '@testing-library/react-native';

import { freshnessView, productProfile, type Product } from '@/entities/product';
import { initI18n } from '@/shared/i18n';
import { ThemeProvider } from '@/shared/theme';

import { InventorySearch } from '../components/InventorySearch';
import type { ShelfItem } from '../components/ShelfSection';

initI18n('uk');

function item(id: string, name: string, category: Product['category'], isForeign = false): ShelfItem {
  const product: Product = {
    id,
    name,
    category,
    barcode: null,
    expiresOn: isForeign ? null : '2026-12-09',
    expiryKind: 'manual',
    quantity: 1,
    status: 'active',
    source: 'manual',
    zone: 'fridge',
    shelf: 'mid',
    isForeign,
    owner: isForeign ? 1 : null,
    addedAt: '2026-12-06T09:00:00Z',
    closedAt: null,
    fridgeId: null,
    addedBy: null,
    updatedAt: null,
    dirty: false,
    deleted: false,
    rev: 0,
  };
  const view = {
    name,
    glyph: 'box' as const,
    days: 3,
    freshness: freshnessView(3),
    label: '3 дні',
    profile: productProfile(name, category),
  };
  return { product, view };
}

const items = [
  item('a', 'Молоко', 'dairy'),
  item('b', 'Яблука', 'fruits'),
  item('c', 'Сир', 'dairy'),
  item('d', 'Чужий торт', 'other', true),
];

async function setup(onOpen = jest.fn()) {
  await render(
    <ThemeProvider name="chrome">
      <InventorySearch items={items} onOpen={onOpen} />
    </ThemeProvider>,
  );
  return onOpen;
}

describe('InventorySearch', () => {
  it('показує свої продукти й чипи лише наявних категорій', async () => {
    await setup();
    expect(screen.getByText('Молоко')).toBeOnTheScreen();
    expect(screen.getByText('Яблука')).toBeOnTheScreen();
    expect(screen.queryByText('Чужий торт')).toBeNull();
    expect(screen.getByText('Усі')).toBeOnTheScreen();
    expect(screen.getByText('Молочне')).toBeOnTheScreen();
    expect(screen.queryByText('М’ясо й риба')).toBeNull();
  });

  it('фільтрує за назвою та категорією і відкриває продукт', async () => {
    const onOpen = await setup();
    await fireEvent.changeText(screen.getByTestId('inventory-search'), 'сир');
    expect(screen.queryByText('Молоко')).toBeNull();
    await fireEvent.press(screen.getByTestId('search-row-c'));
    expect(onOpen).toHaveBeenCalledWith('c');

    await fireEvent.changeText(screen.getByTestId('inventory-search'), 'хліб');
    expect(screen.getByText('Нічого не знайдено')).toBeOnTheScreen();
  });

  it('чип категорії звужує список', async () => {
    await setup();
    await fireEvent.press(screen.getByText('Фрукти'));
    expect(screen.getByText('Яблука')).toBeOnTheScreen();
    expect(screen.queryByText('Молоко')).toBeNull();
  });
});
