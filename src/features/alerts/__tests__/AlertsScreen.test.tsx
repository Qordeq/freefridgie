import { render, screen } from '@testing-library/react-native';

import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Product } from '@/entities/product';
import { initI18n } from '@/shared/i18n';
import { isoDateInDays } from '@/shared/lib';
import { ThemeProvider } from '@/shared/theme';

import { AlertsScreen } from '../screens/AlertsScreen';

jest.mock('@/entities/product/hooks/useActiveProducts', () => ({
  useActiveProducts: () => ({ products: mockProducts, error: undefined, loaded: true }),
}));
jest.mock('@/entities/fridge/hooks/useFridges', () => ({
  useFridgeLayout: () => mockLayout,
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useFocusEffect: jest.fn(),
}));

initI18n('uk');

let mockProducts: Product[] = [];
let mockLayout = { shelves: 3, door: true, drawers: 2 };

function product(id: string, name: string, days: number | null, extra: Partial<Product> = {}): Product {
  return {
    id,
    name,
    category: 'dairy',
    barcode: null,
    expiresOn: days === null ? null : isoDateInDays(days),
    expiryKind: 'manual',
    quantity: 1,
    status: 'active',
    source: 'manual',
    zone: 'fridge',
    shelf: 'mid',
    isForeign: false,
    owner: null,
    addedAt: '2026-12-01T09:00:00Z',
    closedAt: null,
    fridgeId: null,
    addedBy: null,
    updatedAt: null,
    dirty: false,
    deleted: false,
    rev: 0,
    ...extra,
  };
}

const renderScreen = () =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}>
      <ThemeProvider name="chrome">
        <AlertsScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

describe('AlertsScreen', () => {
  it('показує прострочені й ≤3 днів, найтерміновіші першими; без свіжих', async () => {
    mockProducts = [
      product('a', 'Сир', 2),
      product('b', 'Молоко', 1),
      product('c', 'Кефір', -1),
      product('d', 'Йогурт', 0),
      product('e', 'Масло', 10),
    ];
    await renderScreen();
    const titles = screen
      .getAllByText(/термін спливає|: прострочено/)
      .map((n) => (n.props as { children: string }).children);
    expect(titles).toEqual([
      'Кефір: прострочено',
      'Йогурт: термін спливає сьогодні',
      'Молоко: термін спливає завтра',
      'Сир: термін спливає через 2 дні',
    ]);
    expect(screen.queryByText(/Масло/)).toBeNull();
    expect(screen.getAllByText('Середня полиця')).toHaveLength(4);
  });

  it('порожній стан, коли нічого не псується', async () => {
    mockProducts = [product('e', 'Масло', 10)];
    await renderScreen();
    expect(screen.getByText('Усе свіже — нічого не псується')).toBeOnTheScreen();
  });

  it('полицю прибрали з холодильника → показує ту, де продукт стоїть зараз', async () => {
    mockLayout = { shelves: 3, door: false, drawers: 2 };
    mockProducts = [product('a', 'Сік', 1, { shelf: 'door' })];
    await renderScreen();
    expect(screen.getByText('Нижня полиця')).toBeOnTheScreen();
    expect(screen.queryByText('Дверцята')).toBeNull();
  });
});
