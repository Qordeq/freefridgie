import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Product } from '@/entities/product';
import { initI18n } from '@/shared/i18n';
import { useSettingsStore } from '@/features/settings';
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
jest.mock('@/entities/fridge/hooks/useFridges', () => ({
  useFridges: () => ({ fridges: [{ id: 'dorm', isPersonal: false }], loaded: true }),
}));
jest.mock('@/features/account', () => ({ useAccount: () => ({ id: 'me' }) }));
jest.mock('@/services/network/useIsOnline', () => ({ isOnline: jest.fn(async () => mockOnline) }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useFocusEffect: jest.fn(),
  useIsFocused: () => mockFocused,
  useLocalSearchParams: () => ({}),
}));

initI18n('uk');

let mockProducts: Product[] = [];
let mockOnline = true;
let mockFocused = true;

const suggest = jest.fn<ReturnType<RecipeProvider['suggest']>, Parameters<RecipeProvider['suggest']>>();
setRecipeProvider({ suggest });

let client: QueryClient;
afterEach(() => client.clear());

const tree = () => (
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
  </QueryClientProvider>
);
const renderScreen = () => render(tree());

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
  mockFocused = true;
  mockProducts = twoProducts();
  useSettingsStore.setState({ recipeScope: 'all' });
});

describe('RecipesScreen', () => {
  it('< 2 продуктів → «Додайте ще продукти», без запиту', async () => {
    mockProducts = [product('milk', 'Молоко', 1)];
    await renderScreen();
    expect(screen.getByText('Додайте ще продукти, щоб отримати рецепти')).toBeTruthy();
    expect(suggest).not.toHaveBeenCalled();
  });

  it('генерує рецепти, показує картки з «Псується» і кешує їх', async () => {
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
    expect(screen.getByText('Псується: молоко (завтра)')).toBeTruthy();
    // Продукт із позначки «Псується» не повторюється окремим чипом.
    expect(screen.queryByText('Молоко')).toBeNull();
    expect(screen.getByText('Яйця')).toBeTruthy();
    expect(screen.getByTestId('recipes-more')).toHaveStyle({ height: 54, flexGrow: 0 });
    expect(suggest).toHaveBeenCalledWith(
      expect.objectContaining({
        products: [expect.objectContaining({ id: 'milk', daysLeft: 1 }), expect.anything()],
      }),
    );
    expect(readLatestCache()?.recipes.map((r) => r.title)).toEqual(['Омлет']);
  });

  it('порожня відповідь не стирає збережені рецепти й не лишається в кеші', async () => {
    writeCache('інший-склад', [recipe('r1', { title: 'Старий рецепт' })]);
    suggest.mockResolvedValue([]);
    await renderScreen();
    expect(await screen.findByText('Не вдалося скласти страву з цих продуктів')).toBeTruthy();
    expect(readLatestCache()?.recipes.map((r) => r.title)).toEqual(['Старий рецепт']);
  });

  describe('спільний холодильник', () => {
    const dorm = (addedBy: string) => ({ fridgeId: 'dorm', addedBy, updatedAt: '2026-12-22T10:00:00Z' });
    const sent = () => suggest.mock.calls[0]![0].products.map((p) => p.id);

    beforeEach(() => {
      suggest.mockResolvedValue([recipe('r1', { title: 'Омлет' })]);
      mockProducts = [
        product('milk', 'Молоко', 1, dorm('me')),
        product('eggs', 'Яйця', 6, dorm('me')),
        product('cheese', 'Сир', 4, dorm('olia')),
      ];
    });

    it('«Усі» → рецепти з продуктів усіх учасників', async () => {
      await renderScreen();
      await screen.findByText('Омлет');
      expect(sent()).toEqual(['milk', 'cheese', 'eggs']);
    });

    it('«Лише мої» → чужі продукти в рецепти не йдуть', async () => {
      useSettingsStore.setState({ recipeScope: 'mine' });
      await renderScreen();
      await screen.findByText('Омлет');
      expect(sent()).toEqual(['milk', 'eggs']);
    });

    it('«Лише мої», а моїх замало → підказка про налаштування, без запиту', async () => {
      useSettingsStore.setState({ recipeScope: 'mine' });
      mockProducts = mockProducts.slice(1);
      await renderScreen();
      expect(screen.getByText(/Ваших продуктів замало/)).toBeTruthy();
      expect(suggest).not.toHaveBeenCalled();
    });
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

  it('offline без кешу → «Немає зв’язку»', async () => {
    mockOnline = false;
    await renderScreen();
    expect(await screen.findByText('Немає зв’язку')).toBeTruthy();
  });

  it('ліміт → повідомлення про ліміт', async () => {
    suggest.mockRejectedValue(new RecipeError('limit'));
    await renderScreen();
    expect(await screen.findByText('Ліміт рецептів на сьогодні вичерпано. Спробуйте завтра')).toBeTruthy();
  });

  it('екран не відкрито → без запиту; після відкриття — один запит', async () => {
    suggest.mockResolvedValue([recipe('r1', { title: 'Омлет' })]);
    mockFocused = false;
    const view = await renderScreen();
    mockProducts = [...twoProducts(), product('cheese', 'Сир', 4)];
    await view.rerender(tree());
    expect(suggest).not.toHaveBeenCalled();
    mockFocused = true;
    await view.rerender(tree());
    expect(await screen.findByText('Омлет')).toBeTruthy();
    expect(suggest).toHaveBeenCalledTimes(1);
  });

  it('новий склад: поки підбираються нові, видно попередні рецепти', async () => {
    writeCache('інший-склад', [recipe('r1', { title: 'Старий рецепт' })]);
    let finish: (r: ReturnType<typeof recipe>[]) => void = () => {};
    suggest.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderScreen();
    expect(screen.getByText('Старий рецепт')).toBeTruthy();
    expect(screen.getByText('Підбираю нові рецепти…')).toBeTruthy();
    await act(async () => finish([recipe('r2', { title: 'Новий рецепт' })]));
    expect(await screen.findByText('Новий рецепт')).toBeTruthy();
    expect(screen.queryByText('Старий рецепт')).toBeNull();
    expect(screen.queryByTestId('recipes-saved')).toBeNull();
  });

  it('ШІ перевантажений: попередні рецепти лишаються, «Повторити» працює', async () => {
    writeCache('інший-склад', [recipe('r1', { title: 'Старий рецепт' })]);
    suggest.mockRejectedValueOnce(new RecipeError('busy'));
    suggest.mockResolvedValueOnce([recipe('r2', { title: 'Новий рецепт' })]);
    await renderScreen();
    expect(await screen.findByText('ШІ зараз перевантажений. Спробуйте за хвилину')).toBeTruthy();
    expect(screen.getByText('Старий рецепт')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('recipes-retry'));
    expect(await screen.findByText('Новий рецепт')).toBeTruthy();
  });

  it('рецепти отримано на цьому ж екрані → після зміни складу і збою вони лишаються', async () => {
    suggest.mockResolvedValueOnce([recipe('r1', { title: 'Омлет' })]);
    suggest.mockRejectedValueOnce(new RecipeError('busy'));
    const view = await renderScreen();
    expect(await screen.findByText('Омлет')).toBeTruthy();
    mockProducts = [...twoProducts(), product('cheese', 'Сир', 4)];
    await view.rerender(tree());
    expect(await screen.findByText('ШІ зараз перевантажений. Спробуйте за хвилину')).toBeTruthy();
    expect(screen.getByText('Омлет')).toBeTruthy();
  });

  it('ШІ перевантажений без кешу → пояснення і «Повторити»', async () => {
    suggest.mockRejectedValue(new RecipeError('busy'));
    await renderScreen();
    expect(await screen.findByText('ШІ зараз перевантажений. Спробуйте за хвилину')).toBeTruthy();
    expect(screen.getByText('Повторити')).toBeTruthy();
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
