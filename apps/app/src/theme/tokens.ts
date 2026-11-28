/**
 * Design tokens: the only place a raw colour, size or spacing value is written.
 *
 * Components read these through `useTheme()` and never hard-code a hex value or a pixel number.
 * That is what lets dark mode, a rebrand or a spacing tweak be a change to this file instead of a
 * search through every screen.
 *
 * The palette is the one the client approved in the prototype: a warm paper background, forest green
 * for the brand and for offers, and clay for requests.
 */

const palette = {
  // Light
  paper: '#F4F0E6',
  paperDeep: '#ECE6D9',
  white: '#FFFFFF',
  ink: '#1F2A24',
  inkMuted: '#5A635D',
  line: '#E2DBCC',
  stone: '#857D6E',
  forest: '#2F5D4A',
  forestSoft: '#DCEBE2',
  forestInk: '#1F4A38',
  clay: '#7A3414',
  claySoft: '#F6DFCF',
  gold: '#A8741C',
  brick: '#9B2C1F',
  brickSoft: '#F7DAD5',
  terracotta: '#B4532A',

  // Dark
  nightBackground: '#141916',
  nightSurface: '#1D2420',
  nightSurfaceDeep: '#262E29',
  nightLine: '#2F3833',
  nightStone: '#737F77',
  nightInk: '#ECE8DF',
  nightInkMuted: '#A3ACA5',
  mint: '#8CC4A6',
  mintSoft: '#23392E',
  mintInk: '#A8D8BD',
  peach: '#F2B795',
  peachSoft: '#3D2519',
  amber: '#E0A84A',
  salmon: '#F08A7A',
  salmonSoft: '#3D1F1A',
  apricot: '#E9A27C',
} as const;

/**
 * Semantic colours. Components ask for `danger` or `textMuted`, never for a palette name: the name
 * says what the colour is for, so the dark theme can map it to a different shade without a component
 * noticing.
 *
 * `success` / `warning` double as the offer and request colours on the board: green is "sei fazer",
 * clay is "preciso de".
 */
export interface ColorTokens {
  readonly background: string;
  readonly surface: string;
  readonly surfaceMuted: string;
  /** Decorative lines: card edges, dividers. Not required to stand out (WCAG 1.4.11). */
  readonly border: string;
  /**
   * The edge of a control that is identified by its outline — a text field, a switch that is off,
   * an unselected chip. At least 3:1 against the backgrounds it sits on (WCAG 1.4.11, NF10).
   */
  readonly controlBorder: string;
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
  /** The star of a rating. */
  readonly star: string;
  /** The logo's second colour (terracotta), the one that is not the brand green. */
  readonly accent: string;
}

export const lightColors: ColorTokens = {
  background: palette.paper,
  surface: palette.white,
  surfaceMuted: palette.paperDeep,
  border: palette.line,
  controlBorder: palette.stone,
  text: palette.ink,
  textMuted: palette.inkMuted,
  primary: palette.forest,
  primarySoft: palette.forestSoft,
  onPrimary: palette.white,
  success: palette.forestInk,
  successSoft: palette.forestSoft,
  warning: palette.clay,
  warningSoft: palette.claySoft,
  danger: palette.brick,
  dangerSoft: palette.brickSoft,
  star: palette.gold,
  accent: palette.terracotta,
};

export const darkColors: ColorTokens = {
  background: palette.nightBackground,
  surface: palette.nightSurface,
  surfaceMuted: palette.nightSurfaceDeep,
  border: palette.nightLine,
  controlBorder: palette.nightStone,
  text: palette.nightInk,
  textMuted: palette.nightInkMuted,
  primary: palette.mint,
  primarySoft: palette.mintSoft,
  onPrimary: palette.nightBackground,
  success: palette.mintInk,
  successSoft: palette.mintSoft,
  warning: palette.peach,
  warningSoft: palette.peachSoft,
  danger: palette.salmon,
  dangerSoft: palette.salmonSoft,
  star: palette.amber,
  accent: palette.apricot,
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

/**
 * The cap for screens that are worked in rather than read — the manager's panel, with a table and a
 * second column — where 1120 would waste a laptop screen. Only `expanded` differs: below it the layout
 * is a single column and the regular cap already fits.
 */
export const wideContentMaxWidth: Record<Breakpoint, number | undefined> = {
  ...contentMaxWidth,
  expanded: 1360,
};

/** Width of the navigation rail on a desktop-sized window. */
export const sidebarWidth = 220;

/** Horizontal gutter per breakpoint: 16 on a phone, more as the screen grows. */
export const screenGutter: Record<Breakpoint, number> = {
  compact: spacing.md,
  medium: spacing.lg,
  expanded: spacing.xl,
};

/** Smallest comfortable touch target (Apple HIG 44pt, Material 48dp). */
export const minTouchTarget = 44;
