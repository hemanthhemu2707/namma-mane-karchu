export type ThemeName = 'phonepe' | 'light' | 'dark' | 'system';

export interface SemanticTheme {
  bgCanvas: string;
  surfaceCard: string;
  surfaceSubtle: string;
  borderHairline: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accentPrimary: string;
  accentSoft: string;
  statusSuccess: string;
  statusWarning: string;
  statusDanger: string;
  cardShadow: string;
}

export const PRIMITIVES = {
  purple: '#6739B7',
  deepPurple: '#5F259F',
  emerald: '#00B386',
  amber: '#FF9800',
  coral: '#FA3E54',
  indigo: '#6366F1'
};

export const SEMANTIC_THEMES: Record<'phonepe' | 'light' | 'dark', SemanticTheme> = {
  phonepe: {
    bgCanvas: '#0B071A',
    surfaceCard: '#140E2E',
    surfaceSubtle: '#1E173D',
    borderHairline: '#34296B',
    textPrimary: '#FFFFFF',
    textSecondary: '#B8B0D6',
    textMuted: '#7C71A3',
    accentPrimary: '#6739B7',
    accentSoft: 'rgba(103, 57, 183, 0.22)',
    statusSuccess: '#00B386',
    statusWarning: '#FF9800',
    statusDanger: '#FA3E54',
    cardShadow: '0 8px 24px rgba(11, 7, 26, 0.6)'
  },
  light: {
    bgCanvas: '#F7F8FA',
    surfaceCard: '#FFFFFF',
    surfaceSubtle: '#F1F5F9',
    borderHairline: '#E2E8F0',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    accentPrimary: '#5F259F',
    accentSoft: 'rgba(95, 37, 159, 0.10)',
    statusSuccess: '#00B386',
    statusWarning: '#FF9800',
    statusDanger: '#FA3E54',
    cardShadow: '0 2px 10px rgba(15, 23, 42, 0.04)'
  },
  dark: {
    bgCanvas: '#090D16',
    surfaceCard: '#111827',
    surfaceSubtle: '#1E293B',
    borderHairline: '#1F2937',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    accentPrimary: '#6366F1',
    accentSoft: 'rgba(99, 102, 241, 0.16)',
    statusSuccess: '#10B981',
    statusWarning: '#F59E0B',
    statusDanger: '#F43F5E',
    cardShadow: 'none'
  }
};
