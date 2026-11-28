import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BlockWindow, CreateBlockWindowBody } from '@trocas/contract';
import { managerApi, queryKeys } from '@/api';
import { useIdentityKey } from '@/features/session';

/**
 * F13 — the windows in force or still to come, as every resident reads them.
 *
 * Refetched every minute, so a window that starts or ends while the board is open is reflected
 * without a reload. The server is still the one that refuses a request during a window.
 */
export function useUpcomingBlockWindows() {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.upcomingBlockWindows(who),
    queryFn: ({ signal }) => managerApi.listUpcomingBlockWindows(identity, signal),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

/** The window in force right now, if any, from what the server said. */
export function useActiveBlockWindow(): BlockWindow | undefined {
  const windows = useUpcomingBlockWindows();
  return windows.data?.items.find((window) => window.status === 'active');
}

export function useManagerBlockWindows() {
  const { identity, who } = useIdentityKey();

  return useInfiniteQuery({
    queryKey: queryKeys.managerBlockWindows(who),
    queryFn: ({ pageParam, signal }) =>
      managerApi.listManagerBlockWindows(identity, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/**
 * Opening and closing change what residents read and the manager's own list, so each refetches the
 * whole family for this person — and the board, whose request buttons depend on it.
 */
function useBlockWindowMutation<Variables>(run: (variables: Variables) => Promise<BlockWindow>) {
  const { who } = useIdentityKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: run,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.blockWindows(who) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.listings(who) });
    },
  });
}

export function useOpenBlockWindow() {
  const { identity } = useIdentityKey();
  return useBlockWindowMutation((body: CreateBlockWindowBody) =>
    managerApi.createBlockWindow(identity, body),
  );
}

export function useCloseBlockWindow() {
  const { identity } = useIdentityKey();
  return useBlockWindowMutation((windowId: string) =>
    managerApi.closeBlockWindow(identity, windowId),
  );
}
