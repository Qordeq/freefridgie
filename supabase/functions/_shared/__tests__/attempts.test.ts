import { type Attempt, BusyError, firstSuccess, isTemporary } from '../attempts';

const http = (status: number) => Object.assign(new Error(`http ${status}`), { status });

/** Годинник без справжнього очікування. */
function clock() {
  let time = 0;
  const slept: number[] = [];
  return {
    slept,
    advance: (ms: number) => (time += ms),
    options: {
      budgetMs: 38_000,
      attemptMs: 15_000,
      now: () => time,
      sleep: async (ms: number) => {
        slept.push(ms);
        time += ms;
      },
    },
  };
}

const ok = (provider: string, delayMs?: number) => {
  const run = jest.fn(async (_timeoutMs: number) => `від ${provider}`);
  return { provider, delayMs, run } satisfies Attempt<string>;
};
const fail = (provider: string, error: unknown, delayMs?: number) => {
  const run = jest.fn(async (_timeoutMs: number): Promise<string> => {
    throw error;
  });
  return { provider, delayMs, run } satisfies Attempt<string>;
};

describe('firstSuccess', () => {
  it('перша спроба вдала → решта не викликається', async () => {
    const second = ok('b');
    const res = await firstSuccess([ok('a'), second], clock().options);
    expect(res).toEqual({ provider: 'a', value: 'від a' });
    expect(second.run).not.toHaveBeenCalled();
  });

  it('503 → запасна модель; 429 двічі → повтор після паузи', async () => {
    expect(await firstSuccess([fail('a', http(503)), ok('b')], clock().options)).toMatchObject({
      provider: 'b',
    });
    const c = clock();
    const res = await firstSuccess([fail('a', http(429)), fail('b', http(429)), ok('a2', 1_500)], c.options);
    expect(res.provider).toBe('a2');
    expect(c.slept).toEqual([1_500]);
  });

  it('усі спроби невдалі → BusyError, кожен збій повідомлено', async () => {
    const onFail = jest.fn();
    await expect(
      firstSuccess([fail('a', http(503)), fail('b', new Error('timeout'))], { ...clock().options, onFail }),
    ).rejects.toBeInstanceOf(BusyError);
    expect(onFail.mock.calls.map(([p]) => p)).toEqual(['a', 'b']);
  });

  it('постійна помилка (400) зупиняє одразу', async () => {
    const second = ok('b');
    await expect(firstSuccess([fail('a', http(400)), second], clock().options)).rejects.toMatchObject({
      status: 400,
    });
    expect(second.run).not.toHaveBeenCalled();
  });

  it('не виходить за загальний час: остання спроба коротша, зайві пропущено', async () => {
    const c = clock();
    const timeouts: number[] = [];
    const slow = (provider: string): Attempt<string> => ({
      provider,
      run: async (timeoutMs) => {
        timeouts.push(timeoutMs);
        c.advance(timeoutMs);
        throw new Error('timeout');
      },
    });
    await expect(firstSuccess(['a', 'b', 'c', 'd'].map(slow), c.options)).rejects.toBeInstanceOf(BusyError);
    expect(timeouts).toEqual([15_000, 15_000, 8_000]);
  });
});

it.each([
  [http(429), true],
  [http(503), true],
  [http(404), true],
  [new Error('мережа'), true],
  [http(400), false],
  [http(403), false],
])('isTemporary %#', (e, expected) => expect(isTemporary(e)).toBe(expected));
