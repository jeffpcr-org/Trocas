import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateNoticeBody,
  ExchangeGroup,
  RankingPeriod,
  UpdateNoticeBody,
} from '@trocas/contract';
import { managerApi, queryKeys } from '@/api';
import { useIdentityKey } from '@/features/session';

/** F1 — the most active residents in a period. */
export function useRanking(period: RankingPeriod) {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.ranking(who, period),
    queryFn: ({ signal }) => managerApi.getRanking(identity, period, signal),
    staleTime: 60_000,
  });
}

/** F3 — the exchange log, one page at a time, optionally one group of states. */
export function useLogExchanges(group: ExchangeGroup | undefined) {
  const { identity, who } = useIdentityKey();

  return useInfiniteQuery({
    queryKey: queryKeys.logExchanges(who, group),
    queryFn: ({ pageParam, signal }) =>
      managerApi.listLogExchanges(identity, group, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchInterval: 30_000,
  });
}

/** Every notice, including the ones taken down. */
export function useManagerNotices() {
  const { identity, who } = useIdentityKey();

  return useInfiniteQuery({
    queryKey: queryKeys.managerNoticesPage(who),
    queryFn: ({ pageParam, signal }) => managerApi.listManagerNotices(identity, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/**
 * Publishing, editing and taking down all change what residents read *and* what the manager's own
 * list shows, so each one refetches the whole `notices` family for this person.
 */
function useNoticeMutation<Variables, Result>(run: (variables: Variables) => Promise<Result>) {
  const { who } = useIdentityKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: run,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.notices(who) }),
  });
}

export function usePublishNotice() {
  const { identity } = useIdentityKey();
  return useNoticeMutation((body: CreateNoticeBody) => managerApi.createNotice(identity, body));
}

export function useUpdateNotice() {
  const { identity } = useIdentityKey();
  return useNoticeMutation((variables: { id: string; body: UpdateNoticeBody }) =>
    managerApi.updateNotice(identity, variables.id, variables.body),
  );
}

export function useUnpublishNotice() {
  const { identity } = useIdentityKey();
  return useNoticeMutation((noticeId: string) => managerApi.unpublishNotice(identity, noticeId));
}
