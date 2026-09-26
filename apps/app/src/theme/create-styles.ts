import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { useTheme, type Theme } from './use-theme';

/**
 * Builds a hook that returns styles derived from the active theme.
 *
 * ```tsx
 * const useStyles = createStyles((theme) => ({
 *   card: { backgroundColor: theme.colors.surface, padding: theme.spacing.md },
 * }));
 *
 * function Card() {
 *   const styles = useStyles();
 *   return <View style={styles.card} />;
 * }
 * ```
 *
 * Styles are recomputed only when the theme changes (light ↔ dark), not on every render.
 */
export function createStyles<T extends StyleSheet.NamedStyles<T>>(
  factory: (theme: Theme) => T,
): () => T {
  return function useStyles() {
    const theme = useTheme();
    return useMemo(() => StyleSheet.create(factory(theme)), [theme]);
  };
}
