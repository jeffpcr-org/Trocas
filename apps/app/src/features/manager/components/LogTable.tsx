import type { LogExchange } from '@trocas/contract';
import { View, type StyleProp, type TextStyle } from 'react-native';
import { Badge, Card, Text } from '@/components/ui';
import { statusTone } from '@/features/exchanges';
import { formatDateTime, strings } from '@/i18n';
import { createStyles } from '@/theme';

/**
 * The exchange log as a table, for a window wide enough to read across: one row per exchange, with the
 * columns a manager scans — where it stands, what it was about, between whom, and when it last moved.
 *
 * It shows the same facts as `LogCard` and nothing more: no messages, no reasons, no reviews (RN09).
 * On a phone the cards are used instead, because a table of five columns does not fit in 375 pixels.
 */
export function LogTable({ items }: { readonly items: readonly LogExchange[] }) {
  const styles = useStyles();

  return (
    <Card style={styles.card}>
      <View style={styles.row} accessibilityRole="header">
        <HeaderCell style={styles.status} label={strings.panel.columns.status} />
        <HeaderCell style={styles.listing} label={strings.panel.columns.listing} />
        <HeaderCell style={styles.person} label={strings.panel.columns.requester} />
        <HeaderCell style={styles.person} label={strings.panel.columns.provider} />
        <HeaderCell style={styles.date} label={strings.panel.columns.updatedAt} />
      </View>

      {items.map((exchange, index) => (
        <View key={exchange.id} style={[styles.row, styles.body, index % 2 === 1 && styles.stripe]}>
          <View style={styles.status}>
            <Badge
              label={strings.exchanges.status[exchange.status]}
              tone={statusTone(exchange.status)}
            />
          </View>
          <Text variant="label" style={styles.listing} numberOfLines={2}>
            {exchange.listing.title}
          </Text>
          <Text style={styles.person} numberOfLines={1}>
            {exchange.requester.displayName}
          </Text>
          <Text style={styles.person} numberOfLines={1}>
            {exchange.provider.displayName}
          </Text>
          <Text tone="textMuted" style={styles.date}>
            {formatDateTime(exchange.updatedAt)}
          </Text>
        </View>
      ))}
    </Card>
  );
}

function HeaderCell({
  label,
  style,
}: {
  readonly label: string;
  readonly style: StyleProp<TextStyle>;
}) {
  return (
    <Text variant="caption" tone="textMuted" style={style}>
      {label.toUpperCase()}
    </Text>
  );
}

const useStyles = createStyles((theme) => ({
  card: {
    padding: 0,
    gap: 0,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomColor: theme.colors.border,
    borderBottomWidth: 1,
    backgroundColor: theme.colors.surfaceMuted,
  },
  body: {
    minHeight: 52,
    backgroundColor: theme.colors.surface,
  },
  stripe: {
    backgroundColor: theme.colors.background,
  },
  // Column widths: the state and the date have a fixed size, the three text columns share the rest.
  status: { width: 152, alignItems: 'flex-start' },
  listing: { flex: 2, minWidth: 0 },
  person: { flex: 1.2, minWidth: 0 },
  date: { width: 124 },
}));
