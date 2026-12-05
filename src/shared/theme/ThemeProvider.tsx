import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { cameraPalette, palettes, type Palette, type ThemeName } from './tokens';

type ThemeValue = { name: ThemeName; colors: Palette; isLight: boolean };

const ThemeContext = createContext<ThemeValue>({ name: 'chrome', colors: palettes.chrome, isLight: false });

export function ThemeProvider({ name, children }: { name: ThemeName; children: ReactNode }) {
  const value = useMemo<ThemeValue>(
    () => ({ name, colors: palettes[name], isLight: name === 'light' }),
    [name],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Екран камери завжди темний (клас .dk у дизайні). */
export function CameraThemeProvider({ children }: { children: ReactNode }) {
  const value = useMemo<ThemeValue>(() => ({ name: 'chrome', colors: cameraPalette, isLight: false }), []);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  return useContext(ThemeContext);
}
