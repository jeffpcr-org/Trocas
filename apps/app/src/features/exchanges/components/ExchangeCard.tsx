import type { Exchange, ExchangeStatus } from '@trocas/contract';
import { Pressable, View } from 'react-native';
import { Avatar, Badge, Card, Text, type BadgeTone } from '@/components/ui';
import { formatDateTime, strings } from '@/i18n';
import { createStyles } from '@/theme';

/** Waiting on someone is a warning; agreed or done is green; ended without happening is red. */
export function statusTone(status: ExchangeStatus): BadgeTone {
  switch (status) {
    case 'requested':
    case 'awaiting_confirmation':
      return 'warning';
    case 'accepted':
    case 'scheduled':
    case 'completed':
      return 'success';
    case 'declined':
    case 'cancelled':
      return 'danger';
  }
}

export interface ExchangeCardProps {
  readonly exchange: Exchange;
  readonly onPress: () => void;
}

/** One line of "Minhas trocas": who, about what, and where it stands. */
export function ExchangeCard({ exchange, onPress }: ExchangeCardProps) {
  const styles = useStyles();
  const name = exchange.counterpart.displayName;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${exchange.listing.title} ${strings.exchanges.withPerson(name)}, ${strings.exchanges.status[exchange.status]}`}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card>
        <View style={styles.header}>
          <Badge
            label={strings.exchanges.status[exchange.status]}
            tone={statusTone(exchange.status)}
          />
          <Text variant="caption" tone="textMuted">
            {exchange.myRole === 'requester' ? strings.exchanges.youAsk : strings.exchanges.youHelp}
          </Text>
        </View>

        <Text variant="subtitle">{exchange.listing.title}</Text>

        <View style={styles.person}>
          <Avatar name={name} size={28} />
          <Text tone="textMuted" style={styles.grow}>
            {strings.exchanges.withPerson(name)}
          </Text>
        </View>

        {exchange.scheduledFor !== null && exchange.status !== 'completed' ? (
          <Text variant="caption" tone="textMuted">
            {formatDateTime(exchange.scheduledFor)}
            {exchange.place === null ? '' : ` · ${exchange.place}`}
          </Text>
        ) : null}
      </Card>
    </Pressable>
  );
}

const useStyles = createStyles((theme) => ({
  pressed: {
    opacity: 0.85,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  grow: {
    flex: 1,
  },
}));
