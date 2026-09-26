import { View, type ViewProps } from 'react-native';
import { createStyles } from '@/theme';

export interface CardProps extends ViewProps {
  /** `muted` sits one level below a regular card — for secondary or placeholder content. */
  readonly variant?: 'default' | 'muted';
}

export function Card({ variant = 'default', style, ...rest }: CardProps) {
  const styles = useStyles();
  return <View style={[styles.base, variant === 'muted' && styles.muted, style]} {...rest} />;
}

const useStyles = createStyles((theme) => ({
  base: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  muted: {
    backgroundColor: theme.colors.surfaceMuted,
  },
}));
