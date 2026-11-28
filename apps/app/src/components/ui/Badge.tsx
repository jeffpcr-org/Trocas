import { View } from 'react-native';
import { createStyles, type ColorTokens } from '@/theme';
import { Text } from './Text';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger';

export interface BadgeProps {
  readonly label: string;
  readonly tone?: BadgeTone;
}

const TEXT_TONE: Record<BadgeTone, keyof ColorTokens> = {
  neutral: 'textMuted',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
};

/** A short status label. The text carries the meaning; the colour only reinforces it. */
export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const styles = useStyles();
  return (
    <View style={[styles.base, styles[tone]]}>
      <Text variant="label" tone={TEXT_TONE[tone]}>
        {label}
      </Text>
    </View>
  );
}

const useStyles = createStyles((theme) => ({
  base: {
    alignSelf: 'flex-start',
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xxs,
  },
  neutral: { backgroundColor: theme.colors.surfaceMuted },
  success: { backgroundColor: theme.colors.successSoft },
  warning: { backgroundColor: theme.colors.warningSoft },
  danger: { backgroundColor: theme.colors.dangerSoft },
}));
