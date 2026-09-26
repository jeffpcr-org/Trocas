import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { strings } from '@/i18n';
import { createStyles } from '@/theme';
import { Text } from '../ui/Text';
import { Container } from './Container';

export interface AppHeaderProps {
  /** Content aligned to the end of the bar (actions, the future user menu). */
  readonly trailing?: ReactNode;
}

/**
 * The top bar. Compact on phones; on wider screens it also shows the tagline, which there is room
 * for. It will host the navigation for the manager's web panel once there is somewhere to navigate.
 */
export function AppHeader({ trailing }: AppHeaderProps) {
  const styles = useStyles();
  const { isCompact } = useBreakpoint();

  return (
    <View style={styles.bar}>
      <Container style={styles.inner}>
        <View style={styles.brand}>
          <Text variant="subtitle" tone="primary" accessibilityRole="header">
            {strings.appName}
          </Text>
          {isCompact ? null : (
            <Text variant="caption" tone="textMuted">
              {strings.tagline}
            </Text>
          )}
        </View>
        {trailing}
      </Container>
    </View>
  );
}

const useStyles = createStyles((theme) => ({
  bar: {
    backgroundColor: theme.colors.surface,
    borderBottomColor: theme.colors.border,
    borderBottomWidth: 1,
  },
  inner: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.spacing.sm,
  },
}));
