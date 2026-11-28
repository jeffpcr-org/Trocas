import type { Notification } from '@trocas/contract';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { AppHeader, Screen, Stack } from '@/components/layout';
import { Button, Card, EmptyState, ErrorState, LoadingState, Text } from '@/components/ui';
import { formatDateTime, messageForError, strings } from '@/i18n';
import { useTheme } from '@/theme';
import { describeNotification } from '../describe';
import { useMarkAllRead, useMarkRead, useNotifications } from '../hooks/use-notifications';

/**
 * The resident's alerts (F09, T-E01): what happened in their exchanges and the manager's new notices,
 * newest first. Opening one marks it as read and goes to the exchange or to the notices.
 */
export function NotificationsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const notifications = useNotifications();
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();
  const items = notifications.data?.pages.flatMap((page) => page.items) ?? [];
  const anyUnread = items.some((item) => !item.read);

  const open = (notification: Notification) => {
    if (!notification.read) markRead.mutate(notification.id);
    if (notification.exchangeId !== null) {
      router.push({ pathname: '/exchange/[id]', params: { id: notification.exchangeId } });
    } else if (notification.kind === 'notice_published') {
      router.push('/notices');
    }
  };

  return (
    <Screen header={<AppHeader />}>
      <Stack gap="sm">
        <Text variant="title">{strings.notifications.title}</Text>
        <Text tone="textMuted">{strings.notifications.intro}</Text>
        {anyUnread ? (
          <Button
            label={strings.notifications.markAll}
            variant="secondary"
            loading={markAllRead.isPending}
            onPress={() => markAllRead.mutate()}
          />
        ) : null}
      </Stack>

      {notifications.isPending ? <LoadingState /> : null}
      {notifications.isError ? (
        <ErrorState
          message={messageForError(notifications.error)}
          onRetry={() => void notifications.refetch()}
        />
      ) : null}
      {notifications.isSuccess && items.length === 0 ? (
        <EmptyState
          title={strings.notifications.emptyTitle}
          body={strings.notifications.emptyBody}
        />
      ) : null}

      {items.map((notification) => (
        <Pressable
          key={notification.id}
          accessibilityRole="button"
          accessibilityLabel={
            notification.read
              ? describeNotification(notification)
              : `${strings.notifications.unread}: ${describeNotification(notification)}`
          }
          onPress={() => open(notification)}
        >
          <Card variant={notification.read ? 'muted' : 'default'}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {notification.read ? null : (
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    backgroundColor: theme.colors.primary,
                  }}
                />
              )}
              <Text style={{ flex: 1 }}>{describeNotification(notification)}</Text>
            </View>
            <Text variant="caption" tone="textMuted">
              {formatDateTime(notification.createdAt)}
            </Text>
          </Card>
        </Pressable>
      ))}

      {notifications.hasNextPage ? (
        <Button
          label={strings.common.loadMore}
          variant="secondary"
          loading={notifications.isFetchingNextPage}
          onPress={() => void notifications.fetchNextPage()}
        />
      ) : null}
    </Screen>
  );
}
