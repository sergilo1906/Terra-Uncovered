// Proveïdor de tema clar/fosc/sistema per als components 2.0 i prototips sense sobrescriure preferències existents.
import { createContext, type PropsWithChildren, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { useSystemMotion } from '../components/useSystemMotion';
import { darkColors, lightColors, type SemanticColors } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

interface DesignThemeValue {
  preference: ThemePreference;
  setPreference: (next: ThemePreference) => void;
  colors: SemanticColors;
  isDark: boolean;
  reducedMotion: boolean;
  previewScale: number;
}

const DesignThemeContext = createContext<DesignThemeValue>({
  preference: 'light',
  setPreference: () => undefined,
  colors: lightColors,
  isDark: false,
  reducedMotion: false,
  previewScale: 1,
});

export function DesignThemeProvider({
  children,
  initialPreference = 'system',
  overrideReducedMotion,
  previewScale = 1,
}: PropsWithChildren<{ initialPreference?: ThemePreference; overrideReducedMotion?: boolean; previewScale?: number }>) {
  const systemScheme = useColorScheme();
  const systemReduced = useSystemMotion();
  const [preference, setPreference] = useState<ThemePreference>(initialPreference);
  const resolvedMode = preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
  const reducedMotion = systemReduced || overrideReducedMotion === true;

  const value = useMemo<DesignThemeValue>(() => ({
    preference,
    setPreference,
    colors: resolvedMode === 'dark' ? darkColors : lightColors,
    isDark: resolvedMode === 'dark',
    reducedMotion,
    previewScale,
  }), [preference, resolvedMode, reducedMotion, previewScale]);

  return <DesignThemeContext.Provider value={value}>{children}</DesignThemeContext.Provider>;
}

export function useDesignTheme() {
  return useContext(DesignThemeContext);
}
