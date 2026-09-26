/**
 * Design tokens: the only place a raw colour, size or spacing value is written.
 *
 * Components read these through `useTheme()` and never hard-code a hex value or a pixel number.
 * That is what lets dark mode, a rebrand or a spacing tweak be a change to this file instead of a
 * search through every screen.
 */

const palette = {
  teal50: '#F0FDFA',
  teal100: '#CCFBF1',
  teal600: '#0D9488',
  teal700: '#0F766E',
  teal300: '#5EEAD4',
  teal900: '#134E4A',

  slate0: '#FFFFFF',
  slate50: '#F8FAFC',
  slate100: '#F1F5F9',
  slate200: '#E2E8F0',
  slate400: '#94A3B8',
  slate500: '#64748B',
  slate700: '#334155',
  slate800: '#1E293B',
  slate900: '#0F172A',
  slate950: '#020617',

  green100: '#DCFCE7',
  green700: '#15803D',
  green300: '#86EFAC',
  green950: '#052E16',

  amber100: '#FEF3C7',
  amber800: '#92400E',
  amber300: '#FCD34D',
  amber950: '#451A03',

  red100: '#FEE2E2',
  red700: '#B91C1C',
  red300: '#FCA5A5',
  red950: '#450A0A',
} as const;

/**
 * Semantic colours. Components ask for `danger` or `textMuted`, never for `red700`: the name says
 * what the colour is for, so the dark theme can map it to a different shade without a component
 * noticing.
 */
export interface ColorTokens {
  readonly background: string;
  readonly surface: string;
  readonly surfaceMuted: string;
  readonly border: string;
  readonly text: string;
  readonly textMuted: string;
  readonly primary: string;
  readonly primarySoft: string;
  readonly onPrimary: string;
  readonly success: string;
  readonly successSoft: string;
  readonly warning: string;
  readonly warningSoft: string;
  readonly danger: string;
  readonly dangerSoft: string;
}

export const lightColors: ColorTokens = {
  background: palette.slate50,
  surface: palette.slate0,
  surfaceMuted: palette.slate100,
  border: palette.slate200,
  text: palette.slate900,
  textMuted: palette.slate500,
  primary: palette.teal700,
  primarySoft: palette.teal50,
  onPrimary: palette.slate0,
  success: palette.green700,
  successSoft: palette.green100,
  warning: palette.amber800,
  warningSoft: palette.amber100,
  danger: palette.red700,
  dangerSoft: palette.red100,
};

export const darkColors: ColorTokens = {
  background: palette.slate950,
  surface: palette.slate900,
  surfaceMuted: palette.slate800,
  border: palette.slate700,
  text: palette.slate50,
  textMuted: palette.slate400,
  primary: palette.teal300,
  primarySoft: palette.teal900,
  onPrimary: palette.slate950,
  success: palette.green300,
  successSoft: palette.green950,
  warning: palette.amber300,
  warningSoft: palette.amber950,
  danger: palette.red300,
  dangerSoft: palette.red950,
};

/** A 4-point scale. Use the step, not the number: `spacing.md`, not `16`. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export type SpacingToken = keyof typeof spacing;

export const radii = {
  sm: 6,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 32, lineHeight: 40, fontWeight: '700' },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  subtitle: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
} as const;

export type TypographyVariant = keyof typeof typography;

/**
 * Minimum widths, in density-independent pixels, at which each breakpoint starts.
 *
 * Mobile first: `compact` is the default and everything else is an enhancement for wider screens.
 * `medium` is a large phone in landscape or a small tablet; `expanded` is a tablet or a laptop
 * browser, where the web version for the building manager will mostly be used.
 */
export const breakpoints = {
  compact: 0,
  medium: 600,
  expanded: 1024,
} as const;

export type Breakpoint = keyof typeof breakpoints;

/**
 * How wide content may grow before it stops being comfortable to read. `undefined` means no cap
 * (not `Infinity`, which the web renderer would turn into an invalid CSS value).
 */
export const contentMaxWidth: Record<Breakpoint, number | undefined> = {
  compact: undefined,
  medium: 720,
  expanded: 1120,
};

/** Horizontal gutter per breakpoint: 16 on a phone, more as the screen grows. */
export const screenGutter: Record<Breakpoint, number> = {
  compact: spacing.md,
  medium: spacing.lg,
  expanded: spacing.xl,
};

/** Smallest comfortable touch target (Apple HIG 44pt, Material 48dp). */
export const minTouchTarget = 44;
