import { useRouter } from 'expo-router';
import { AppHeader, ResponsiveGrid, Screen, Stack } from '@/components/layout';
import { Button, EmptyState, ErrorState, LoadingState, Text } from '@/components/ui';
import { useMe } from '@/features/session';
import { messageForError, strings } from '@/i18n';
import { NoticeCard } from '../components/NoticeCard';
import { useNotices } from '../hooks/use-notices';

/**
 * The condominium's notice board (T-F04): what the manager has told everyone, newest first.
 *
 * Every resident sees the same list, and only their own condominium's — the API scopes it. A manager
 * also gets a way into the screen where notices are written; the server refuses anyone else.
 */
export function NoticesScreen() {
  const router = useRouter();
  const me = useMe();
  const notices = useNotices();
  const items = notices.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Screen header={<AppHeader />}>
      <Stack gap="sm">
        <Text variant="title">{strings.notices.title}</Text>
        <Text tone="textMuted">{strings.notices.intro}</Text>
        {me.data?.role === 'manager' ? (
          <Button
            label={strings.notices.manage}
            fullWidth
            onPress={() => router.push('/manager/notices')}
          />
        ) : null}
      </Stack>

      {notices.isPending ? <LoadingState /> : null}
      {notices.isError ? (
        <ErrorState
          message={messageForError(notices.error)}
          onRetry={() => void notices.refetch()}
        />
      ) : null}
      {notices.isSuccess && items.length === 0 ? (
        <EmptyState title={strings.notices.emptyTitle} body={strings.notices.emptyBody} />
      ) : null}

      <ResponsiveGrid columns={{ compact: 1, medium: 1, expanded: 2 }}>
        {items.map((notice) => (
          <NoticeCard key={notice.id} notice={notice} />
        ))}
      </ResponsiveGrid>

      {notices.hasNextPage ? (
        <Button
          label={strings.common.loadMore}
          variant="secondary"
          loading={notices.isFetchingNextPage}
          onPress={() => void notices.fetchNextPage()}
        />
      ) : null}
    </Screen>
  );
}
