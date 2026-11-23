import type { DisputeFilter, ManagedDispute } from '@trocas/contract';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { BackHeader, Screen, Stack } from '@/components/layout';
import {
  Badge,
  Banner,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  LoadingState,
  Text,
} from '@/components/ui';
import { useMe } from '@/features/session';
import { formatDateTime, messageForError, strings } from '@/i18n';
import { useManagedDisputes } from '../hooks/use-disputes';

const FILTERS: readonly { key: DisputeFilter | undefined; label: string }[] = [
  { key: 'pending', label: strings.disputes.filters.pending },
  { key: 'resolved', label: strings.disputes.filters.resolved },
  { key: undefined, label: strings.disputes.filters.all },
];

export const DISPUTE_TONE = {
  open: 'danger',
  in_mediation: 'warning',
  resolved: 'success',
  closed_without_mediation: 'neutral',
} as const;

/**
 * The manager's list of disputes (G3, T-G02), pending first by default. Each one opens the case; the
 * list itself shows what was reported and about which exchange, never the chat.
 */
export function ManagerDisputesScreen() {
  const me = useMe();
  const router = useRouter();
  const [filter, setFilter] = useState<DisputeFilter | undefined>('pending');
  const disputes = useManagedDisputes(filter);
  const items = disputes.data?.pages.flatMap((page) => page.items) ?? [];

  if (me.isSuccess && me.data.role !== 'manager') {
    return (
      <Screen header={<BackHeader title={strings.disputes.title} />}>
        <Banner tone="warning" title={strings.panel.notAnAdmin} />
      </Screen>
    );
  }

  const open = (dispute: ManagedDispute) =>
    router.push({ pathname: '/manager/disputes/[id]', params: { id: dispute.id } });

  return (
    <Screen header={<BackHeader title={strings.disputes.title} wide />} wide>
      <Text tone="textMuted">{strings.disputes.intro}</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Stack direction="row" gap="sm">
          {FILTERS.map((option) => (
            <Chip
              key={option.label}
              label={option.label}
              selected={filter === option.key}
              onPress={() => setFilter(option.key)}
            />
          ))}
        </Stack>
      </ScrollView>

      {disputes.isPending ? <LoadingState /> : null}
      {disputes.isError ? (
        <ErrorState
          message={messageForError(disputes.error)}
          onRetry={() => void disputes.refetch()}
        />
      ) : null}
      {disputes.isSuccess && items.length === 0 ? (
        <EmptyState title={strings.disputes.empty} />
      ) : null}

      {items.map((dispute) => (
        <Pressable
          key={dispute.id}
          accessibilityRole="button"
          accessibilityLabel={`${strings.disputes.caseTitle}: ${dispute.exchange.listing.title}`}
          onPress={() => open(dispute)}
        >
          <Card>
            <View style={{ flexDirection: 'row' }}>
              <Badge
                label={strings.disputes.status[dispute.status]}
                tone={DISPUTE_TONE[dispute.status]}
              />
            </View>
            <Text variant="subtitle">{dispute.exchange.listing.title}</Text>
            <Text numberOfLines={2}>{dispute.reason}</Text>
            <Text variant="caption" tone="textMuted">
              {strings.disputes.openedBy(dispute.openedBy.displayName)}{' '}
              {strings.disputes.openedOn(formatDateTime(dispute.createdAt))}
            </Text>
          </Card>
        </Pressable>
      ))}

      {disputes.hasNextPage ? (
        <Button
          label={strings.common.loadMore}
          variant="secondary"
          loading={disputes.isFetchingNextPage}
          onPress={() => void disputes.fetchNextPage()}
        />
      ) : null}
    </Screen>
  );
}
