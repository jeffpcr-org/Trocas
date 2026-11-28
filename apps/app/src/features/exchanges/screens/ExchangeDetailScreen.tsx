import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { BackHeader, Screen, Stack } from '@/components/layout';
import { Avatar, Badge, Button, Card, ErrorState, LoadingState, Text } from '@/components/ui';
import { ExchangeDisputes } from '@/features/disputes';
import { formatDateTime, messageForError, strings } from '@/i18n';
import { createStyles } from '@/theme';
import { ExchangeActions } from '../components/ExchangeActions';
import { ScheduleHistory } from '../components/ScheduleHistory';
import { statusTone } from '../components/ExchangeCard';
import { useExchange } from '../hooks/use-exchanges';

/**
 * One exchange (T-C02): where it stands, with whom, when and where, and what the caller can do next.
 *
 * The facts come from the server; the buttons come from `exchange.allowed` (see `ExchangeActions`).
 * Below the date and place, the history of how they were set and changed (C7).
 * The chat is a separate screen so this one stays about the exchange and not about the conversation.
 */
export function ExchangeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exchangeId = id ?? '';
  const router = useRouter();
  const styles = useStyles();
  const query = useExchange(exchangeId);

  if (query.isPending) {
    return (
      <Screen header={<BackHeader />}>
        <LoadingState />
      </Screen>
    );
  }

  if (query.isError) {
    return (
      <Screen header={<BackHeader />}>
        <ErrorState message={messageForError(query.error)} onRetry={() => void query.refetch()} />
      </Screen>
    );
  }

  const exchange = query.data;
  const closed = exchange.status === 'declined' || exchange.status === 'cancelled';

  return (
    <Screen header={<BackHeader title={strings.exchange.title} />}>
      <Stack gap="sm">
        <Badge
          label={strings.exchanges.status[exchange.status]}
          tone={statusTone(exchange.status)}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${strings.exchange.about}: ${exchange.listing.title}`}
          onPress={() =>
            router.push({ pathname: '/listing/[id]', params: { id: exchange.listing.id } })
          }
        >
          <Text variant="title">{exchange.listing.title}</Text>
        </Pressable>
        <Text tone="textMuted">
          {exchange.myRole === 'requester' ? strings.exchanges.youAsk : strings.exchanges.youHelp}
        </Text>
      </Stack>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${strings.listing.seeProfile}: ${exchange.counterpart.displayName}`}
        onPress={() =>
          router.push({ pathname: '/resident/[id]', params: { id: exchange.counterpart.id } })
        }
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Card>
          <View style={styles.person}>
            <Avatar name={exchange.counterpart.displayName} size={44} />
            <View style={styles.grow}>
              <Text variant="caption" tone="textMuted">
                {strings.exchange.counterpart}
              </Text>
              <Text variant="subtitle">{exchange.counterpart.displayName}</Text>
              <Text variant="caption" tone="textMuted">
                {exchange.counterpart.location ?? ''}
              </Text>
            </View>
            <Text variant="label" tone="primary">
              {strings.listing.seeProfile} ›
            </Text>
          </View>
        </Card>
      </Pressable>

      {closed && exchange.closure !== null ? (
        <Card variant="muted">
          <Text variant="label" tone="danger">
            {strings.exchange.closure(
              exchange.closure.byMe,
              exchange.status as 'declined' | 'cancelled',
            )}
          </Text>
          <Text variant="label" tone="textMuted">
            {strings.exchange.reasonLabel}
          </Text>
          <Text>{exchange.closure.reason}</Text>
        </Card>
      ) : null}

      {!closed ? (
        <Card variant="muted">
          <Text variant="label" tone="textMuted">
            {strings.exchange.when}
          </Text>
          <Text>
            {exchange.scheduledFor === null
              ? strings.exchange.notScheduled
              : formatDateTime(exchange.scheduledFor)}
          </Text>
          <Text variant="label" tone="textMuted">
            {strings.exchange.where}
          </Text>
          <Text>{exchange.place ?? strings.exchange.notScheduled}</Text>
          {exchange.completedAt === null ? null : (
            <>
              <Text variant="label" tone="textMuted">
                {strings.exchange.completedAt}
              </Text>
              <Text>{formatDateTime(exchange.completedAt)}</Text>
            </>
          )}
        </Card>
      ) : null}

      <ScheduleHistory exchangeId={exchange.id} />

      {exchange.allowed.message || closed ? (
        <Button
          label={strings.exchange.openChat}
          variant="secondary"
          fullWidth
          onPress={() =>
            router.push({ pathname: '/exchange/[id]/chat', params: { id: exchange.id } })
          }
        />
      ) : null}

      <ExchangeActions exchange={exchange} />

      <ExchangeDisputes exchangeId={exchange.id} exchangeStatus={exchange.status} />
    </Screen>
  );
}

const useStyles = createStyles((theme) => ({
  pressed: {
    opacity: 0.85,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  grow: {
    flex: 1,
  },
}));
