import { useColorScheme } from 'react-native';
import { darkColors, lightColors, radii, spacing, typography, type ColorTokens } from './tokens';

export interface Theme {
  readonly scheme: 'light' | 'dark';
  readonly colors: ColorTokens;
  readonly spacing: typeof spacing;
  readonly radii: typeof radii;
  readonly typography: typeof typography;
}

const lightTheme: Theme = { scheme: 'light', colors: lightColors, spacing, radii, typography };
const darkTheme: Theme = { scheme: 'dark', colors: darkColors, spacing, radii, typography };

/**
 * The active theme, following the operating system's light/dark setting.
 *
 * A plain hook rather than a context because the only input today is the system setting. When the
 * app gets its own light/dark switch, this becomes a context provider and no component changes:
 * they all go through this hook already.
 */
export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? darkTheme : lightTheme;
}
