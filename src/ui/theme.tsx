import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  StyleSheet,
  useColorScheme,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { colors as lightColors, eveningColors, type Palette } from './tokens';

/** What she chooses in Settings. `system` follows the phone. */
export type ThemeMode = 'system' | 'light' | 'evening';
export type Scheme = 'light' | 'evening';

export type Theme = { scheme: Scheme; colors: Palette };

export const LIGHT_THEME: Theme = { scheme: 'light', colors: lightColors };
export const EVENING_THEME: Theme = { scheme: 'evening', colors: eveningColors };

const ThemeContext = createContext<Theme>(LIGHT_THEME);

export function resolveScheme(
  mode: ThemeMode,
  system: 'light' | 'dark' | null | undefined,
): Scheme {
  if (mode === 'system') return system === 'dark' ? 'evening' : 'light';
  return mode;
}

type Props = { mode?: ThemeMode; children: ReactNode };

/** Provides the palette. Without a provider components fall back to light. */
export function ThemeProvider({ mode = 'system', children }: Props) {
  const system = useColorScheme();
  const scheme = resolveScheme(mode, system);
  const value = scheme === 'evening' ? EVENING_THEME : LIGHT_THEME;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

type Styles = Record<string, ViewStyle | TextStyle | ImageStyle>;

/**
 * Theme-aware `StyleSheet.create`: `const useStyles = makeStyles((c) => ({ ... }))`, then
 * `const styles = useStyles()` inside the component. Colours come from the palette argument.
 */
export function makeStyles<T extends Styles>(factory: (c: Palette) => T): () => T {
  return function useStyles() {
    const { colors } = useTheme();
    return useMemo(() => StyleSheet.create(factory(colors)), [colors]);
  };
}
