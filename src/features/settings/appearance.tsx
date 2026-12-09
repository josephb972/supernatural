import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useRepositories } from '@/lib/repositories';
import { setHapticsEnabled, ThemeProvider, type ThemeMode } from '@/ui';

const THEME_KEY = 'ui.theme';
const HAPTICS_KEY = 'ui.haptics';
const MODES: readonly ThemeMode[] = ['system', 'light', 'evening'];

type Appearance = {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  haptics: boolean;
  setHaptics: (on: boolean) => void;
};

const AppearanceContext = createContext<Appearance | null>(null);

/** Null when no provider is mounted (tests, gallery): Settings then hides the Appearance group. */
export function useAppearance(): Appearance | null {
  return useContext(AppearanceContext);
}

/**
 * Owns the theme choice (System / Light / Evening) and the haptics switch. Both are device-local
 * display settings: no schema change, not health data, not part of the export.
 */
export function AppearanceProvider({ children }: { children: ReactNode }) {
  const { settings } = useRepositories();
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [haptics, setHapticsState] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.all([settings.get(THEME_KEY), settings.getBool(HAPTICS_KEY, true)])
      .then(([m, h]) => {
        if (!alive) return;
        if (MODES.includes(m as ThemeMode)) setModeState(m as ThemeMode);
        setHapticsState(h);
        setHapticsEnabled(h);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [settings]);

  const setMode = useCallback(
    (m: ThemeMode) => {
      setModeState(m);
      settings.set(THEME_KEY, m).catch(() => {});
    },
    [settings],
  );
  const setHaptics = useCallback(
    (on: boolean) => {
      setHapticsState(on);
      setHapticsEnabled(on);
      settings.setBool(HAPTICS_KEY, on).catch(() => {});
    },
    [settings],
  );

  const value = useMemo(
    () => ({ mode, setMode, haptics, setHaptics }),
    [mode, setMode, haptics, setHaptics],
  );
  return (
    <AppearanceContext.Provider value={value}>
      <ThemeProvider mode={mode}>{children}</ThemeProvider>
    </AppearanceContext.Provider>
  );
}
