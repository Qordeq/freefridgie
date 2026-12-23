import { act, renderHook } from '@testing-library/react-native';

import { useToday } from '../useToday';

afterEach(() => jest.useRealTimers());

it('оновлює дату після опівночі й у добу на 25 годин', async () => {
  // 25.10.2026 годинник в Україні переводять назад; у поясі без переведення тест теж чинний.
  jest.useFakeTimers({ now: new Date(2026, 9, 25, 0, 30) });
  const { result } = await renderHook(() => useToday());
  expect(result.current.getDate()).toBe(25);
  const midnight = new Date(2026, 9, 26).getTime();
  await act(async () => {
    jest.advanceTimersByTime(midnight - Date.now() + 2000);
  });
  expect(result.current.getDate()).toBe(26);
});
