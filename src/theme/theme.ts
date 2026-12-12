/**
 * Unified visual design system for Ruvo (Editorial Monochrome).
 *
 * Light mode: warm editorial stone (#F5F5F3), pure white cards (#FFFFFF),
 * deep obsidian ink (#121212) as the primary action and text color.
 * Dark mode: true neutral carbon (#0A0A0B), layered graphite surfaces
 * (#141416 -> #1E1E21), crisp alabaster ink (#F5F5F7) as the primary action.
 * Color is reserved strictly for financial semantics (income, expense, warning).
 */

export type ThemeMode = 'system' | 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  textPrimary: string;
  textSecondary: string;
  /** Subtle hairline border for cards and list dividers. */
  border: string;
  borderSubtle: string;
  /** Higher-contrast border for interactive inputs and outlined controls (>= 3:1 WCAG 1.4.11). */
  borderControl: string;
  primary: string;
  primaryDark: string;
  onPrimary: string;
  expense: string;
  income: string;
  warning: string;
  danger: string;
  accent: string;
  subtleGreen: string;
  subtleRed: string;
  subtleWarning: string;
  errorBackground: string;
  /* Legacy aliases kept in sync with primary semantic tokens. */
  text: string;
  textMuted: string;
}

export const lightColors: ThemeColors = {
  background: '#F5F5F3',
  surface: '#FFFFFF',
  surfaceElevated: '#ECECE8',
  textPrimary: '#121212',
  textSecondary: '#52524E',
  border: '#E4E4DF',
  borderSubtle: '#E4E4DF',
  borderControl: '#757570',
  primary: '#121212',
  primaryDark: '#2E2E2C',
  onPrimary: '#FFFFFF',
  expense: '#C23B2B',
  income: '#147249',
  warning: '#9A5600',
  danger: '#B42318',
  accent: '#9A5600',
  subtleGreen: '#E7F4EE',
  subtleRed: '#FCECEB',
  subtleWarning: '#FBF2DF',
  errorBackground: '#FCECEB',
  text: '#121212',
  textMuted: '#52524E',
};

export const darkColors: ThemeColors = {
  background: '#0A0A0B',
  surface: '#141416',
  surfaceElevated: '#1E1E21',
  textPrimary: '#F5F5F7',
  textSecondary: '#B0B0B8',
  border: '#242428',
  borderSubtle: '#242428',
  borderControl: '#6E6E77',
  primary: '#F5F5F7',
  primaryDark: '#D4D4DC',
  onPrimary: '#0A0A0B',
  expense: '#F07167',
  income: '#52C98A',
  warning: '#EAB354',
  danger: '#F59B94',
  accent: '#EAB354',
  subtleGreen: '#12241B',
  subtleRed: '#2B1615',
  subtleWarning: '#292011',
  errorBackground: '#2B1615',
  text: '#F5F5F7',
  textMuted: '#B0B0B8',
};

/** Backward-compatible light palette alias. */
export const colors: ThemeColors = lightColors;

function channelToLinear(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const value = hex.trim();
  const match = /^#([0-9a-fA-F]{6})$/.exec(value);
  if (!match) {
    throw new RangeError(`Expected a #RRGGBB colour, received "${hex}".`);
  }
  const digits = match[1];
  const red = channelToLinear(Number.parseInt(digits.slice(0, 2), 16));
  const green = channelToLinear(Number.parseInt(digits.slice(2, 4), 16));
  const blue = channelToLinear(Number.parseInt(digits.slice(4, 6), 16));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** WCAG 2.x contrast ratio between two `#RRGGBB` colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const luminanceA = relativeLuminance(a);
  const luminanceB = relativeLuminance(b);
  const lighter = Math.max(luminanceA, luminanceB);
  const darker = Math.min(luminanceA, luminanceB);
  return (lighter + 0.05) / (darker + 0.05);
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  sheet: 24,
  pill: 999,
} as const;

export const fontSize = {
  micro: 11,
  caption: 12,
  small: 13,
  body: 16,
  label: 15,
  heading: 20,
  title: 24,
  metric: 36,
} as const;

/** Minimum interactive target (48 dp). */
export const minTouchTarget = fontSize.body + spacing.xxl;

/** Restrained shadow reserved for floating controls (FAB, sheets). */
export const elevation = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.12,
  shadowRadius: 12,
  elevation: 4,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export const typography = {
  overline: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter-600',
    letterSpacing: 0.7,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter-500',
  },
  meta: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter-400',
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'Inter-400',
  },
  bodyMedium: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: 'Inter-600',
  },
  section: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: 'Inter-600',
    letterSpacing: -0.2,
  },
  headline: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'SpaceGrotesk-700',
    letterSpacing: -0.5,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
    fontFamily: 'SpaceGrotesk-700',
    letterSpacing: -0.6,
  },
  metric: {
    fontSize: 36,
    lineHeight: 42,
    fontFamily: 'SpaceGrotesk-700',
    letterSpacing: -1.1,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  metricMedium: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'SpaceGrotesk-700',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  amount: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter-600',
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
} as const;

/** Unified token export verified by design-asset tests. */
export const tokens = {
  spacing: { ...spacing, section: 20, gutter: 16 },
  radii: { ...radius, card: 16, smallCard: 12 },
  type: {
    labelSmall: typography.overline,
    label: typography.caption,
    body: typography.body,
    headline: typography.headline,
    metric: typography.metric,
  },
  shadow: {
    card: elevation,
    floating: elevation,
  },
} as const;
