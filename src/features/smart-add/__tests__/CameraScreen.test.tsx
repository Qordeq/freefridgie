import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initI18n } from '@/shared/i18n';

import { useAddFlow, type ProductDraft } from '../model/addFlow';
import { CameraScreen } from '../screens/CameraScreen';

/** Ефекти фокуса екрана (свої має і камера, і Screen). */
const mockFocus = new Set<() => void>();
let mockPermission: { granted: boolean; status: string; canAskAgain: boolean } | null = null;
const mockRequest = jest.fn(async () => ({ granted: false }));

jest.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [mockPermission, mockRequest],
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useFocusEffect: (effect: () => void) => {
    mockFocus.add(effect);
  },
}));
jest.mock('@/entities/product/repository/productRepository', () => ({
  getProductRepository: () => ({ findLatestByBarcode: () => null }),
}));

initI18n('uk');

const renderCamera = () =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}>
      <CameraScreen />
    </SafeAreaProvider>,
  );

describe('CameraScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFocus.clear();
  });

  it('без дозволу — пояснення, «Відкрити налаштування» і «Ввести вручну»', async () => {
    mockPermission = { granted: false, status: 'denied', canAskAgain: false };
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await renderCamera();
    expect(screen.getByText('Камера потрібна, щоб додавати продукти одним фото')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Відкрити налаштування'));
    expect(open).toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Ввести вручну'));
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/add/manual', params: {} });
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('ще не питали — системний запит дозволу; процес додавання стартує', async () => {
    mockPermission = { granted: false, status: 'undetermined', canAskAgain: true };
    await renderCamera();
    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(['capturing', 'permissionDenied']).toContain(useAddFlow.getState().state.step);
  });

  it('хрестик скасовує процес і закриває камеру', async () => {
    mockPermission = { granted: true, status: 'granted', canAskAgain: true };
    await renderCamera();
    expect(screen.getByTestId('camera-shutter')).toBeDisabled();
    await fireEvent.press(screen.getByTestId('camera-close'));
    expect(useAddFlow.getState().state).toEqual({ step: 'cancelled' });
    expect(router.back).toHaveBeenCalled();
  });

  it('повернення з «Розпізнано» системною кнопкою «Назад» → можна знімати знову', async () => {
    mockPermission = { granted: true, status: 'granted', canAskAgain: true };
    await renderCamera();
    const { dispatch } = useAddFlow.getState();
    dispatch({ type: 'shoot' });
    dispatch({ type: 'review', draft: {} as ProductDraft });
    expect(useAddFlow.getState().state.step).toBe('review');
    await act(async () => mockFocus.forEach((effect) => effect()));
    expect(useAddFlow.getState().state).toEqual({ step: 'capturing', mode: 'product' });
  });

  it('камеру закрили під час розпізнавання → запізніла відповідь ігнорується', async () => {
    mockPermission = { granted: true, status: 'granted', canAskAgain: true };
    const view = await renderCamera();
    useAddFlow.getState().dispatch({ type: 'shoot' });
    expect(useAddFlow.getState().state.step).toBe('analyzing');
    await view.unmount();
    expect(useAddFlow.getState().state).toEqual({ step: 'cancelled' });
  });
});
