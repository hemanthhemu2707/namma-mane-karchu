import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { ThemeName, SemanticTheme, SEMANTIC_THEMES } from '../theme/tokens';
import {
  THEME_OPTIONS,
  ThemeOptionItem,
  getSavedTheme,
  resolveTheme,
  applyTheme
} from '../services/theme';

interface ThemeContextType {
  themePreference: ThemeName;
  resolvedThemeName: 'phonepe' | 'light' | 'dark';
  theme: SemanticTheme;
  setThemePreference: (pref: ThemeName) => void;
  setTheme: (themeId: string) => void;
  currentTheme: string;
  handleToggleTheme: () => void;
  themes: ThemeOptionItem[];
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themePreference, setThemePreferenceState] = useState<ThemeName>(() => getSavedTheme());

  const [systemIsDark, setSystemIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  // Listen to OS system media query changes in real time
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // Dynamic System Media Query Resolution
  const resolvedThemeName = useMemo<'phonepe' | 'light' | 'dark'>(() => {
    return resolveTheme(themePreference, systemIsDark);
  }, [themePreference, systemIsDark]);

  // Semantic Color Matrix Token Object
  const theme = useMemo<SemanticTheme>(() => {
    return SEMANTIC_THEMES[resolvedThemeName] || SEMANTIC_THEMES.phonepe;
  }, [resolvedThemeName]);

  const setThemePreference = useCallback((pref: ThemeName) => {
    setThemePreferenceState(pref);
    const resolved = resolveTheme(pref, systemIsDark);
    applyTheme(resolved, pref);
  }, [systemIsDark]);

  const setTheme = useCallback((themeId: string) => {
    if (themeId === 'phonepe' || themeId === 'light' || themeId === 'dark' || themeId === 'system') {
      setThemePreference(themeId as ThemeName);
    } else {
      setThemePreference('phonepe');
    }
  }, [setThemePreference]);

  // 1-Tap Quick Cycle Toggle: phonepe -> light -> dark -> phonepe
  const handleToggleTheme = useCallback(() => {
    const nextTheme: 'phonepe' | 'light' | 'dark' =
      resolvedThemeName === 'phonepe'
        ? 'light'
        : resolvedThemeName === 'light'
        ? 'dark'
        : 'phonepe';
    setThemePreference(nextTheme);
  }, [resolvedThemeName, setThemePreference]);

  // DOM & Hardware Synchronization
  useEffect(() => {
    applyTheme(resolvedThemeName, themePreference);
  }, [resolvedThemeName, themePreference]);

  return (
    <ThemeContext.Provider
      value={{
        themePreference,
        resolvedThemeName,
        theme,
        setThemePreference,
        setTheme,
        currentTheme: resolvedThemeName,
        handleToggleTheme,
        themes: THEME_OPTIONS
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
