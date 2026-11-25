import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsApi, queryKeys } from '@/api';
import { useIdentityKey } from '@/features/session';

/** The caller's notifications, newest first. */
export function useNotifications() {
  const { identity, who } = useIdentityKey();

  return useInfiniteQuery({
    queryKey: queryKeys.notificationsList(who),
    queryFn: ({ pageParam, signal }) =>
      notificationsApi.listNotifications(identity, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchInterval: 30_000,
  });
}

/** The number on the menu. Polled, so a new request shows up without the person doing anything. */
export function useUnreadCount() {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.unreadCount(who),
    queryFn: ({ signal }) => notificationsApi.unreadCount(identity, signal),
    refetchInterval: 30_000,
  });
}

function useNotificationMutation<Variables, Result>(
  run: (variables: Variables) => Promise<Result>,
) {
  const { who } = useIdentityKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: run,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications(who) }),
  });
}

export function useMarkRead() {
  const { identity } = useIdentityKey();
  return useNotificationMutation((notificationId: string) =>
    notificationsApi.markRead(identity, notificationId),
  );
}

export function useMarkAllRead() {
  const { identity } = useIdentityKey();
  return useNotificationMutation((_: void) => notificationsApi.markAllRead(identity));
}
