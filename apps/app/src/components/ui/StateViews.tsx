import { ActivityIndicator, View } from 'react-native';
import { strings } from '@/i18n';
import { createStyles, useTheme } from '@/theme';
import { Banner } from './Banner';
import { Button } from './Button';
import { Card } from './Card';
import { Text } from './Text';

/** The three states every data screen has besides "here is the data". */

export function LoadingState({ label = strings.common.loading }: { readonly label?: string }) {
  const styles = useStyles();
  const theme = useTheme();

  return (
    <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator color={theme.colors.primary} />
      <Text tone="textMuted">{label}</Text>
    </View>
  );
}

export interface ErrorStateProps {
  readonly message: string;
  readonly onRetry?: () => void;
}

/** What the person reads comes from the error code (`messageForError`), never from the exception. */
export function ErrorState({ message, onRetry }: ErrorStateProps) {
  const styles = useStyles();

  return (
    <View style={styles.stack}>
      <Banner tone="danger" title={message} />
      {onRetry === undefined ? null : (
        <Button label={strings.common.retry} variant="secondary" onPress={onRetry} />
      )}
    </View>
  );
}

export interface EmptyStateProps {
  readonly title: string;
  readonly body?: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}

export function EmptyState({ title, body, actionLabel, onAction }: EmptyStateProps) {
  return (
    <Card variant="muted">
      <Text variant="subtitle">{title}</Text>
      {body === undefined ? null : <Text tone="textMuted">{body}</Text>}
      {actionLabel !== undefined && onAction !== undefined ? (
        <Button label={actionLabel} variant="secondary" onPress={onAction} />
      ) : null}
    </Card>
  );
}

const useStyles = createStyles((theme) => ({
  center: {
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xl,
  },
  stack: {
    gap: theme.spacing.sm,
  },
}));
