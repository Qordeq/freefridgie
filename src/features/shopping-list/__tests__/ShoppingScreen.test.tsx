import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initI18n } from '@/shared/i18n';
import { ThemeProvider } from '@/shared/theme';

import type { ShoppingItem } from '../model/createShoppingRepository';
import { ShoppingScreen } from '../screens/ShoppingScreen';

const mockRepo = { add: jest.fn(), setDone: jest.fn(), remove: jest.fn(), clearDone: jest.fn() };
let mockItems: ShoppingItem[] = [];

jest.mock('../model/shoppingRepository', () => ({ getShoppingRepository: () => mockRepo }));
jest.mock('../hooks/useShoppingItems', () => ({
  useShoppingItems: () => ({ items: mockItems, loaded: true }),
}));
jest.mock('@/features/fridges', () => ({ FridgeSwitcher: () => null }));
jest.mock('@/features/account', () => ({ useAccount: () => null }));
jest.mock('@/entities/fridge', () => ({ useActiveFridge: () => null, useFridgeMembers: () => [] }));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: () => true, replace: jest.fn() },
  useFocusEffect: jest.fn(),
}));

initI18n('uk');

const item = (id: string, name: string, done = false): ShoppingItem => ({
  id,
  name,
  note: null,
  done,
  createdAt: '2026-12-06T09:00:00Z',
  fridgeId: null,
  addedBy: null,
  updatedAt: null,
  dirty: false,
  deleted: false,
  rev: 0,
});

const renderScreen = () =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}>
      <ThemeProvider name="chrome">
        <ShoppingScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockItems = [];
});

describe('ShoppingScreen', () => {
  it('порожній стан', async () => {
    await renderScreen();
    expect(screen.getByText('Список покупок порожній')).toBeTruthy();
  });

  it('додає пункт кнопкою «+» і очищає поле', async () => {
    mockRepo.add.mockReturnValue(item('1', 'Хліб'));
    await renderScreen();
    await fireEvent.changeText(screen.getByTestId('shopping-input'), 'Хліб');
    await fireEvent.press(screen.getByTestId('shopping-add'));
    expect(mockRepo.add).toHaveBeenCalledWith('Хліб');
    expect(screen.getByTestId('shopping-input').props.value).toBe('');
  });

  it('галочка, видалення і «Очистити куплене»', async () => {
    mockItems = [item('1', 'Хліб'), item('2', 'Сметана', true)];
    await renderScreen();
    expect(screen.getByText('Куплено: 1')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('shopping-item-Хліб'));
    expect(mockRepo.setDone).toHaveBeenCalledWith('1', true);
    await fireEvent.press(screen.getByTestId('shopping-item-Сметана'));
    expect(mockRepo.setDone).toHaveBeenCalledWith('2', false);
    await fireEvent.press(screen.getByTestId('shopping-remove-Хліб'));
    expect(mockRepo.remove).toHaveBeenCalledWith('1');
    await fireEvent.press(screen.getByTestId('shopping-clear'));
    expect(mockRepo.clearDone).toHaveBeenCalled();
  });
});
