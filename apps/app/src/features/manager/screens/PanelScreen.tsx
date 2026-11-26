import type { ExchangeGroup, RankingPeriod } from '@trocas/contract';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { AppHeader, ResponsiveGrid, Screen, Stack } from '@/components/layout';
import { Banner, Button, Chip, EmptyState, ErrorState, LoadingState, Text } from '@/components/ui';
import { useMe } from '@/features/session';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { messageForError, strings } from '@/i18n';
import { LogCard } from '../components/LogCard';
import { LogTable } from '../components/LogTable';
import { RankingList } from '../components/RankingList';
import { useLogExchanges, useRanking } from '../hooks/use-manager';

const PERIODS: readonly RankingPeriod[] = ['30d', '90d', 'year', 'all'];

type GroupFilter = ExchangeGroup | undefined;

const GROUPS: readonly { key: GroupFilter; label: string }[] = [
  { key: undefined, label: strings.exchanges.groups.all },
  { key: 'requested', label: strings.exchanges.groups.requested },
  { key: 'in_progress', label: strings.exchanges.groups.in_progress },
  { key: 'completed', label: strings.exchanges.groups.completed },
  { key: 'closed', label: strings.exchanges.groups.closed },
];

/**
 * The manager's panel (T-F01, T-F02, T-F05): who is active, and what is happening in the condominium.
 *
 * Designed for the desktop first: on a window wide enough, the ranking is a narrow column beside the
 * exchange log, which becomes a table; on a phone the two blocks stack and the log is a list of
 * cards. Everything shown is a count or a state: the panel is how a manager keeps an eye on the
 * community without reading anyone's conversations.
 *
 * Only a manager reaches this screen's data. The check is on the server; the gate below only stops a
 * resident from seeing a screen that would answer with an error.
 */
export function PanelScreen() {
  const me = useMe();

  return (
    <Screen header={<AppHeader wide />} wide>
      {me.isPending ? <LoadingState /> : null}
      {me.isError ? (
        <ErrorState message={messageForError(me.error)} onRetry={() => void me.refetch()} />
      ) : null}
      {me.isSuccess && me.data.role !== 'manager' ? (
        <Banner tone="warning" title={strings.panel.notAnAdmin} />
      ) : null}
      {me.isSuccess && me.data.role === 'manager' ? <ManagerPanel /> : null}
    </Screen>
  );
}

function ManagerPanel() {
  const router = useRouter();
  const { atLeast } = useBreakpoint();
  const [period, setPeriod] = useState<RankingPeriod>('30d');
  const [group, setGroup] = useState<GroupFilter>(undefined);

  const ranking = useRanking(period);
  const log = useLogExchanges(group);
  const logItems = log.data?.pages.flatMap((page) => page.items) ?? [];
  const wide = atLeast('expanded');

  const rankingBlock = (
    <Stack gap="sm" style={wide ? { width: 340 } : undefined}>
      <Text variant="title">{strings.panel.rankingTitle}</Text>
      <Text variant="caption" tone="textMuted">
        {strings.panel.rankingHint}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Stack direction="row" gap="sm">
          {PERIODS.map((option) => (
            <Chip
              key={option}
              label={strings.panel.periods[option]}
              selected={period === option}
              onPress={() => setPeriod(option)}
            />
          ))}
        </Stack>
      </ScrollView>

      {ranking.isPending ? <LoadingState /> : null}
      {ranking.isError ? (
        <ErrorState
          message={messageForError(ranking.error)}
          onRetry={() => void ranking.refetch()}
        />
      ) : null}
      {ranking.isSuccess && ranking.data.items.length === 0 ? (
        <EmptyState title={strings.panel.rankingEmpty} />
      ) : null}
      {ranking.isSuccess && ranking.data.items.length > 0 ? (
        <RankingList
          entries={ranking.data.items}
          onOpen={(id) => router.push({ pathname: '/resident/[id]', params: { id } })}
        />
      ) : null}
    </Stack>
  );

  const logBlock = (
    <Stack gap="sm" style={wide ? { flex: 1, minWidth: 0 } : undefined}>
      <Text variant="title">{strings.panel.logTitle}</Text>
      <Text variant="caption" tone="textMuted">
        {strings.panel.logHint}
      </Text>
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

      {log.isPending ? <LoadingState /> : null}
      {log.isError ? (
        <ErrorState message={messageForError(log.error)} onRetry={() => void log.refetch()} />
      ) : null}
      {log.isSuccess && logItems.length === 0 ? (
        <EmptyState title={strings.panel.logEmpty} />
      ) : null}

      {wide ? (
        logItems.length > 0 ? (
          <LogTable items={logItems} />
        ) : null
      ) : (
        <ResponsiveGrid columns={{ compact: 1, medium: 1, expanded: 1 }}>
          {logItems.map((exchange) => (
            <LogCard key={exchange.id} exchange={exchange} />
          ))}
        </ResponsiveGrid>
      )}

      {log.hasNextPage ? (
        <Button
          label={strings.common.loadMore}
          variant="secondary"
          loading={log.isFetchingNextPage}
          onPress={() => void log.fetchNextPage()}
        />
      ) : null}
    </Stack>
  );

  return (
    <Stack gap="lg">
      <Stack
        direction={wide ? 'row' : 'column'}
        gap="sm"
        justify="space-between"
        align={wide ? 'flex-end' : undefined}
      >
        <Stack gap="sm" style={wide ? { flex: 1 } : undefined}>
          <Text variant="display">{strings.panel.title}</Text>
          <Text tone="textMuted">{strings.panel.intro}</Text>
        </Stack>
        <Stack direction={wide ? 'row' : 'column'} gap="sm">
          <Button
            label={strings.notices.manage}
            variant={wide ? 'primary' : 'secondary'}
            fullWidth={!wide}
            onPress={() => router.push('/manager/notices')}
          />
          <Button
            label={strings.blockWindows.manage}
            variant="secondary"
            fullWidth={!wide}
            onPress={() => router.push('/manager/block-windows')}
          />
          <Button
            label={strings.disputes.manage}
            variant="secondary"
            fullWidth={!wide}
            onPress={() => router.push('/manager/disputes')}
          />
          <Button
            label={strings.reports.manage}
            variant="secondary"
            fullWidth={!wide}
            onPress={() => router.push('/manager/reports')}
          />
        </Stack>
      </Stack>

      {wide ? (
        <View style={{ flexDirection: 'row', gap: 32, alignItems: 'flex-start' }}>
          {rankingBlock}
          {logBlock}
        </View>
      ) : (
        <>
          {rankingBlock}
          {logBlock}
        </>
      )}
    </Stack>
  );
}
