import { render, screen } from '@testing-library/react-native';

import { palettes, ThemeProvider } from '@/shared/theme';

import { Icon, ICON_NAMES, Pill, Toggle } from '..';

describe('shared/ui', () => {
  it('має всі 35 SVG-символів з дизайну + доповнення cart і pen', async () => {
    expect(ICON_NAMES).toHaveLength(37);
    expect(ICON_NAMES).toContain('cart');
    expect(ICON_NAMES).toContain('pen');
    for (const name of ICON_NAMES) await render(<Icon name={name} color="#fff" />);
  });

  it('Pill показує текст', async () => {
    await render(
      <ThemeProvider name="chrome">
        <Pill tone="pr" icon="alert" label="Прострочено" />
      </ThemeProvider>,
    );
    expect(screen.getByText('Прострочено')).toBeOnTheScreen();
  });

  it('Toggle має роль switch і стан', async () => {
    await render(
      <ThemeProvider name="light">
        <Toggle value label="Сповіщення" onChange={() => {}} />
      </ThemeProvider>,
    );
    expect(screen.getByRole('switch', { name: 'Сповіщення' })).toBeChecked();
  });

  it('палітри всіх тем мають однаковий набір токенів', () => {
    const k = Object.keys(palettes.chrome).sort();
    for (const p of Object.values(palettes)) expect(Object.keys(p).sort()).toEqual(k);
  });
});
