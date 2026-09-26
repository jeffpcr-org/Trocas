import { View } from 'react-native';
import { createStyles } from '@/theme';
import { Text } from './Text';

export interface BannerProps {
  readonly title: string;
  readonly body?: string;
  readonly tone?: 'info' | 'warning' | 'danger';
}

/** A full-width notice. Announced to screen readers as soon as it appears. */
export function Banner({ title, body, tone = 'info' }: BannerProps) {
  const styles = useStyles();
  const textTone = tone === 'info' ? 'primary' : tone;

  return (
    <View
      style={[styles.base, styles[tone]]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Text variant="label" tone={textTone}>
        {title}
      </Text>
      {body !== undefined ? (
        <Text variant="caption" tone={textTone}>
          {body}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = createStyles((theme) => ({
  base: {
    borderRadius: theme.radii.md,
    borderWidth: 1,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.xxs,
  },
  info: { backgroundColor: theme.colors.primarySoft, borderColor: theme.colors.primary },
  warning: { backgroundColor: theme.colors.warningSoft, borderColor: theme.colors.warning },
  danger: { backgroundColor: theme.colors.dangerSoft, borderColor: theme.colors.danger },
}));
