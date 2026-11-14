import { useInfiniteQuery } from '@tanstack/react-query';
import { managerApi, queryKeys } from '@/api';
import { useIdentityKey } from '@/features/session';

/** The notices that are up, newest first (T-F04). Polled: a notice is news, and news should arrive. */
export function useNotices() {
  const { identity, who } = useIdentityKey();

  return useInfiniteQuery({
    queryKey: queryKeys.noticesPage(who),
    queryFn: ({ pageParam, signal }) => managerApi.listNotices(identity, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchInterval: 30_000,
  });
}
