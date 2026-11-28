import { useWindowDimensions } from 'react-native';
import { breakpoints, type Breakpoint } from '@/theme';

const ORDER: readonly Breakpoint[] = ['compact', 'medium', 'expanded'];

/** Pure, so it can be tested without rendering anything. */
export function breakpointForWidth(width: number): Breakpoint {
  if (width >= breakpoints.expanded) return 'expanded';
  if (width >= breakpoints.medium) return 'medium';
  return 'compact';
}

export interface BreakpointInfo {
  readonly breakpoint: Breakpoint;
  readonly width: number;
  /** True on phones in portrait — the layout the app is designed for first. */
  readonly isCompact: boolean;
  /** True from `bp` upwards: `atLeast('medium')` is true on medium and expanded. */
  readonly atLeast: (bp: Breakpoint) => boolean;
}

/**
 * The current breakpoint, updated on rotation, window resize and split-screen.
 *
 * Reads the window, not the screen: on the web and in split-screen those differ, and it is the
 * window the layout has to fit in.
 */
export function useBreakpoint(): BreakpointInfo {
  const { width } = useWindowDimensions();
  const breakpoint = breakpointForWidth(width);
  const index = ORDER.indexOf(breakpoint);

  return {
    breakpoint,
    width,
    isCompact: breakpoint === 'compact',
    atLeast: (bp) => index >= ORDER.indexOf(bp),
  };
}

/**
 * Picks a value per breakpoint, falling back to the nearest smaller one that is defined.
 *
 * ```ts
 * const columns = useResponsiveValue({ compact: 1, medium: 2, expanded: 3 });
 * const padding = useResponsiveValue({ compact: 16, expanded: 32 }); // 16 on medium
 * ```
 */
export function useResponsiveValue<T>(values: { compact: T } & Partial<Record<Breakpoint, T>>): T {
  const { breakpoint } = useBreakpoint();
  return pickResponsiveValue(values, breakpoint);
}

export function pickResponsiveValue<T>(
  values: { compact: T } & Partial<Record<Breakpoint, T>>,
  breakpoint: Breakpoint,
): T {
  for (let i = ORDER.indexOf(breakpoint); i >= 0; i -= 1) {
    const key = ORDER[i];
    if (key === undefined) continue;
    const value = values[key];
    if (value !== undefined) return value;
  }
  return values.compact;
}
