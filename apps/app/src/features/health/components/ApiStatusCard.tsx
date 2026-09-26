import type { HealthResponse } from '@trocas/contract';
import { View } from 'react-native';
import { Stack } from '@/components/layout';
import { Badge, Button, Card, Text, type BadgeTone } from '@/components/ui';
import { strings } from '@/i18n';
import { createStyles } from '@/theme';

export interface ApiStatusCardProps {
  readonly health: HealthResponse | undefined;
  readonly isLoading: boolean;
  /** pt-BR message for the failure, already translated from the error code. */
  readonly errorMessage: string | null;
  readonly apiUrl: string;
  readonly isRefreshing: boolean;
  readonly onRetry: () => void;
}

/**
 * Presentational: renders whatever state it is given and fetches nothing. The data comes from
 * `useHealth()` in the screen, which keeps this component trivial to test and to preview.
 */
export function ApiStatusCard({
  health,
  isLoading,
  errorMessage,
  apiUrl,
  isRefreshing,
  onRetry,
}: ApiStatusCardProps) {
  const styles = useStyles();
  const status = describeStatus(health, isLoading, errorMessage);

  return (
    <Card>
      <Stack direction="row" justify="space-between" align="center" gap="sm" wrap>
        <Text variant="subtitle">{strings.health.title}</Text>
        <Badge label={status.label} tone={status.tone} />
      </Stack>

      {errorMessage !== null ? <Text tone="danger">{errorMessage}</Text> : null}

      {health !== undefined ? (
        <View style={styles.rows}>
          <Row
            label={strings.health.database}
            value={
              health.database === 'ok' ? strings.health.databaseOk : strings.health.databaseDown
            }
          />
          <Row label={strings.health.identityMode} value={health.authMode} />
        </View>
      ) : null}

      <Row label={strings.health.address} value={apiUrl} />

      {isLoading ? null : (
        <Button
          label={strings.health.retry}
          variant="secondary"
          loading={isRefreshing}
          onPress={onRetry}
        />
      )}
    </Card>
  );
}

function Row({ label, value }: { readonly label: string; readonly value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text variant="caption" tone="textMuted">
        {label}
      </Text>
      <Text variant="label" selectable style={styles.value}>
        {value}
      </Text>
    </View>
  );
}

function describeStatus(
  health: HealthResponse | undefined,
  isLoading: boolean,
  errorMessage: string | null,
): { label: string; tone: BadgeTone } {
  if (isLoading) return { label: strings.health.checking, tone: 'neutral' };
  if (errorMessage !== null || health === undefined) {
    return { label: strings.health.offline, tone: 'danger' };
  }
  return health.status === 'ok'
    ? { label: strings.health.online, tone: 'success' }
    : { label: strings.health.degraded, tone: 'warning' };
}

const useStyles = createStyles((theme) => ({
  rows: {
    gap: theme.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.spacing.md,
    flexWrap: 'wrap',
  },
  value: {
    flexShrink: 1,
  },
}));
