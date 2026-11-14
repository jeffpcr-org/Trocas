import type { LogExchange } from '@trocas/contract';
import { View } from 'react-native';
import { Badge, Card, Text } from '@/components/ui';
import { statusTone } from '@/features/exchanges';
import { formatDateTime, strings } from '@/i18n';
import { createStyles } from '@/theme';

/**
 * One line of the exchange log: what it was about, between whom, where it stands and when it last
 * changed. It shows the *fact* of the exchange. There is nothing here to open and nothing to read
 * beyond this — the conversation belongs to the two residents (RN09).
 */
export function LogCard({ exchange }: { readonly exchange: LogExchange }) {
  const styles = useStyles();

  return (
    <Card>
      <View style={styles.header}>
        <Badge
          label={strings.exchanges.status[exchange.status]}
          tone={statusTone(exchange.status)}
        />
        <Text variant="caption" tone="textMuted">
          {strings.panel.updatedAt(formatDateTime(exchange.updatedAt))}
        </Text>
      </View>
      <Text variant="subtitle">{exchange.listing.title}</Text>
      <Text tone="textMuted">{strings.panel.requestedBy(exchange.requester.displayName)}</Text>
      <Text tone="textMuted">{strings.panel.providedBy(exchange.provider.displayName)}</Text>
    </Card>
  );
}

const useStyles = createStyles((theme) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    flexWrap: 'wrap',
  },
}));
