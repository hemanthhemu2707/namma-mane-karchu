import { ThemeName, SemanticTheme, SEMANTIC_THEMES } from '../theme/tokens';

export const THEME_STORAGE_KEY = 'fintracker_theme';
export const THEME_PREF_KEY = 'fintracker_theme_pref';

export interface ThemeOptionItem {
  id: ThemeName;
  label: string;
  subtitle: string;
  colorHex: string;
}

export const THEME_OPTIONS: ThemeOptionItem[] = [
  {
    id: 'phonepe',
    label: 'PhonePe',
    subtitle: 'Signature Deep Indigo & Royal Purple',
    colorHex: '#6739B7'
  },
  {
    id: 'light',
    label: 'Light',
    subtitle: 'Clean Daylight Soft Slate & Crisp White',
    colorHex: '#5F259F'
  },
  {
    id: 'dark',
    label: 'Dark',
    subtitle: 'Obsidian Graphite Slate & Indigo',
    colorHex: '#6366F1'
  },
  {
    id: 'system',
    label: 'System',
    subtitle: 'Automatically sync with device appearance',
    colorHex: '#3B82F6'
  }
];

export const STATUS_BAR_COLORS: Record<'phonepe' | 'light' | 'dark', string> = {
  phonepe: '#0B071A',
  light: '#F7F8FA',
  dark: '#090D16'
};

export function getSavedTheme(): ThemeName {
  if (typeof window === 'undefined') return 'phonepe';
  const saved = localStorage.getItem(THEME_PREF_KEY) || localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'phonepe' || saved === 'light' || saved === 'dark' || saved === 'system') {
    return saved as ThemeName;
  }
  return 'phonepe';
}

export function resolveTheme(preference: ThemeName, isSystemDark = false): 'phonepe' | 'light' | 'dark' {
  if (preference === 'phonepe') return 'phonepe';
  if (preference === 'light') return 'light';
  if (preference === 'dark') return 'dark';
  if (preference === 'system') {
    return isSystemDark ? 'phonepe' : 'light';
  }
  return 'phonepe';
}

export function applyTheme(resolvedTheme: 'phonepe' | 'light' | 'dark', preference?: ThemeName): void {
  if (typeof document === 'undefined') return;

  document.documentElement.setAttribute('data-theme', resolvedTheme);
  localStorage.setItem(THEME_STORAGE_KEY, resolvedTheme);
  if (preference) {
    localStorage.setItem(THEME_PREF_KEY, preference);
  }

  // Mobile & Safari address bar color
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', STATUS_BAR_COLORS[resolvedTheme] || '#0B071A');
  }
}
