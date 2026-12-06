import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Product } from '@/entities/product';
import { initI18n } from '@/shared/i18n';
import { ThemeProvider } from '@/shared/theme';

import { useFavorites } from '../model/favoritesStore';
import { clearRecipeCache, readLatestCache, writeCache } from '../model/recipeCache';
import { recipeProductsOf, recipesCacheKey } from '../model/recipeInputs';
import { RecipeError, type RecipeProvider } from '../services/recipeProvider';
import { setRecipeProvider } from '../services/recipeProviderRegistry';
import { RecipesScreen } from '../screens/RecipesScreen';
import { product, recipe } from '../__fixtures__/recipes';

jest.mock('@/entities/product/hooks/useActiveProducts', () => ({
  useActiveProducts: () => ({ products: mockProducts, error: undefined, loaded: true }),
}));
jest.mock('@/services/network/useIsOnline', () => ({ isOnline: jest.fn(async () => mockOnline) }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useFocusEffect: jest.fn(),
  useLocalSearchParams: () => ({}),
}));

initI18n('uk');

let mockProducts: Product[] = [];
let mockOnline = true;

const suggest = jest.fn<ReturnType<RecipeProvider['suggest']>, Parameters<RecipeProvider['suggest']>>();
setRecipeProvider({ suggest });

let client: QueryClient;
afterEach(() => client.clear());

const renderScreen = () =>
  render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}>
        <ThemeProvider name="chrome">
          <RecipesScreen />
        </ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );

const twoProducts = () => [product('milk', 'Молоко', 1), product('eggs', 'Яйця', 6, { category: 'other' })];

beforeEach(() => {
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, networkMode: 'always', gcTime: 0 },
      mutations: { retry: false, networkMode: 'always', gcTime: 0 },
    },
  });
  clearRecipeCache();
  useFavorites.setState({ items: [] });
  suggest.mockReset();
  mockOnline = true;
  mockProducts = twoProducts();
});

describe('RecipesScreen', () => {
  it('< 2 продуктів → «Додайте ще продукти», без запиту', async () => {
    mockProducts = [product('milk', 'Молоко', 1)];
    await renderScreen();
    expect(screen.getByText('Додайте ще продукти, щоб отримати рецепти')).toBeTruthy();
    expect(suggest).not.toHaveBeenCalled();
  });

  it('генерує рецепти, показує картки з «Рятує» і кешує їх', async () => {
    suggest.mockResolvedValue([
      recipe('r1', {
        title: 'Омлет',
        usesProductIds: ['milk', 'eggs'],
        productNames: { milk: 'Молоко', eggs: 'Яйця' },
      }),
    ]);
    await renderScreen();
    expect(await screen.findByText('Омлет')).toBeTruthy();
    expect(screen.getByText('Усе є')).toBeTruthy();
    expect(screen.getByText('15 хв')).toBeTruthy();
    expect(screen.getByText('Рятує: молоко (завтра)')).toBeTruthy();
    expect(suggest).toHaveBeenCalledWith(
      expect.objectContaining({
        products: [expect.objectContaining({ id: 'milk', daysLeft: 1 }), expect.anything()],
      }),
    );
    expect(readLatestCache()?.recipes.map((r) => r.title)).toEqual(['Омлет']);
  });

  it('є кеш для складу → без запиту', async () => {
    const items = recipeProductsOf(mockProducts, new Date());
    writeCache(recipesCacheKey(items, 2, 30), [recipe('r1', { title: 'З кешу' })]);
    await renderScreen();
    expect(screen.getByText('З кешу')).toBeTruthy();
    expect(suggest).not.toHaveBeenCalled();
  });

  it('offline: показує останній кеш з позначкою «Збережені рецепти»', async () => {
    writeCache('інший-склад', [recipe('r1', { title: 'Старий рецепт' })]);
    mockOnline = false;
    await renderScreen();
    expect(await screen.findByText('Збережені рецепти')).toBeTruthy();
    expect(screen.getByText('Старий рецепт')).toBeTruthy();
    expect(suggest).not.toHaveBeenCalled();
  });

  it("offline без кешу → «Немає зв'язку»", async () => {
    mockOnline = false;
    await renderScreen();
    expect(await screen.findByText("Немає зв'язку")).toBeTruthy();
  });

  it('ліміт → повідомлення про ліміт', async () => {
    suggest.mockRejectedValue(new RecipeError('limit'));
    await renderScreen();
    expect(await screen.findByText('Ліміт рецептів на сьогодні вичерпано. Спробуйте завтра')).toBeTruthy();
  });

  it('♥ зберігає рецепт в обраних; фільтр «Вечеря» ховає сніданок', async () => {
    suggest.mockResolvedValue([recipe('r1', { title: 'Омлет' })]);
    await renderScreen();
    await screen.findByText('Омлет');
    await fireEvent.press(screen.getByTestId('recipe-fav-r1'));
    expect(useFavorites.getState().items.map((r) => r.id)).toEqual(['r1']);
    await fireEvent.press(screen.getByText('Вечеря'));
    expect(screen.queryByText('Омлет')).toBeNull();
    expect(screen.getByText('Нічого не знайдено')).toBeTruthy();
  });

  it('«Інші варіанти» надсилає exclude з показаними назвами', async () => {
    suggest.mockResolvedValueOnce([recipe('r1', { title: 'Омлет' })]);
    suggest.mockResolvedValueOnce([recipe('r2', { title: 'Сирники' })]);
    await renderScreen();
    await screen.findByText('Омлет');
    await act(async () => {
      fireEvent.press(screen.getByTestId('recipes-more'));
    });
    expect(await screen.findByText('Сирники')).toBeTruthy();
    expect(suggest).toHaveBeenLastCalledWith(expect.objectContaining({ exclude: ['Омлет'] }));
    expect(screen.queryByText('Омлет')).toBeNull();
  });
});
