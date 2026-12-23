import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Product } from '@/entities/product';
import { initI18n } from '@/shared/i18n';
import { ThemeProvider } from '@/shared/theme';
import { useToastStore } from '@/shared/ui';

import { product, recipe } from '../__fixtures__/recipes';
import { useFavorites } from '../model/favoritesStore';
import { RecipeScreen } from '../screens/RecipeScreen';

const mockShop = { addMany: jest.fn() };
const mockMarkConsumed = jest.fn((ids: string[]) => ids.length);
let mockProducts: Product[] = [];

jest.mock('@/features/shopping-list', () => ({ getShoppingRepository: () => mockShop }));
jest.mock('@/entities/product', () => ({
  ...jest.requireActual('@/entities/product'),
  useActiveProducts: () => ({ products: mockProducts, error: undefined, loaded: true }),
  getProductRepository: () => ({ markConsumed: mockMarkConsumed }),
}));
jest.mock('@/entities/fridge/hooks/useFridges', () => ({
  useFridges: () => ({ fridges: [{ id: 'dorm', isPersonal: false }], loaded: true }),
}));
jest.mock('@/features/account', () => ({ useAccount: () => ({ id: 'me' }) }));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: () => true, replace: jest.fn() },
  useFocusEffect: jest.fn(),
  useLocalSearchParams: () => ({ id: 'r1' }),
}));

initI18n('uk');

const renderScreen = () =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}>
      <ThemeProvider name="chrome">
        <RecipeScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

const lastToast = () => useToastStore.getState().message;

beforeEach(() => {
  jest.clearAllMocks();
  mockProducts = [product('milk', 'Молоко', 1), product('cheese', 'Сир', 3)];
  useFavorites.setState({
    items: [
      recipe('r1', {
        title: 'Сирники',
        usesProductIds: ['milk', 'cheese', 'gone'],
        productNames: { milk: 'Молоко', cheese: 'Сир', gone: 'Яйця' },
        missing: ['Сметана'],
      }),
    ],
  });
});

describe('RecipeScreen', () => {
  it("інгредієнти: є / базові / бракує (з'їдений продукт теж бракує)", async () => {
    await renderScreen();
    expect(screen.getByText('Сирники')).toBeTruthy();
    expect(screen.getByText('Є в холодильнику')).toBeTruthy();
    expect(screen.getByText('Базові продукти')).toBeTruthy();
    expect(screen.getByText('Бракує')).toBeTruthy();
    expect(screen.getByText('Не вистачає 2')).toBeTruthy();
  });

  it('«Додати відсутнє до списку покупок»', async () => {
    mockShop.addMany.mockReturnValue(2);
    await renderScreen();
    await fireEvent.press(screen.getByTestId('recipe-add-missing'));
    expect(mockShop.addMany).toHaveBeenCalledWith(['Яйця', 'Сметана']);
    expect(lastToast()).toBe('Додано до списку покупок: 2 пункти');
  });

  it('«Приготував» → позначені продукти consumed', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByTestId('recipe-cooked'));
    await fireEvent.press(screen.getByTestId('cooked-item-cheese'));
    await fireEvent.press(screen.getByTestId('cooked-confirm'));
    expect(mockMarkConsumed).toHaveBeenCalledWith(['milk']);
    expect(lastToast()).toBe('Смачного! Використано 1 продукт');
  });
});
