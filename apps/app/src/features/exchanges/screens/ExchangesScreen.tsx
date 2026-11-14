import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { AppHeader, ResponsiveGrid, Screen, Stack } from '@/components/layout';
import { Button, Chip, EmptyState, ErrorState, LoadingState, Text } from '@/components/ui';
import { messageForError, strings } from '@/i18n';
import { ExchangeCard } from '../components/ExchangeCard';
import { useExchanges } from '../hooks/use-exchanges';

type GroupFilter = 'requested' | 'in_progress' | 'completed' | 'closed' | undefined;

const GROUPS: readonly { key: GroupFilter; label: string }[] = [
  { key: undefined, label: strings.exchanges.groups.all },
  { key: 'requested', label: strings.exchanges.groups.requested },
  { key: 'in_progress', label: strings.exchanges.groups.in_progress },
  { key: 'completed', label: strings.exchanges.groups.completed },
  { key: 'closed', label: strings.exchanges.groups.closed },
];

/** "Minhas trocas" (T-C01): every exchange the caller takes part in, grouped by where it stands. */
export function ExchangesScreen() {
  const router = useRouter();
  const [group, setGroup] = useState<GroupFilter>(undefined);
  const exchanges = useExchanges(group);
  const items = exchanges.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Screen header={<AppHeader />}>
      <Stack gap="sm">
        <Text variant="title">{strings.exchanges.title}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Stack direction="row" gap="sm">
            {GROUPS.map((option) => (
              <Chip
                key={option.label}
                label={option.label}
                selected={group === option.key}
                onPress={() => setGroup(option.key)}
              />
            ))}
          </Stack>
        </ScrollView>
      </Stack>

      {exchanges.isPending ? <LoadingState /> : null}
      {exchanges.isError ? (
        <ErrorState
          message={messageForError(exchanges.error)}
          onRetry={() => void exchanges.refetch()}
        />
      ) : null}
      {exchanges.isSuccess && items.length === 0 ? (
        <EmptyState title={strings.exchanges.emptyTitle} body={strings.exchanges.emptyBody} />
      ) : null}

      <ResponsiveGrid columns={{ compact: 1, medium: 1, expanded: 2 }}>
        {items.map((exchange) => (
          <ExchangeCard
            key={exchange.id}
            exchange={exchange}
            onPress={() => router.push({ pathname: '/exchange/[id]', params: { id: exchange.id } })}
          />
        ))}
      </ResponsiveGrid>

      {exchanges.hasNextPage ? (
        <Button
          label={strings.common.loadMore}
          variant="secondary"
          loading={exchanges.isFetchingNextPage}
          onPress={() => void exchanges.fetchNextPage()}
        />
      ) : null}
    </Screen>
  );
}
