import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DisputeFilter } from '@trocas/contract';
import { disputesApi, queryKeys } from '@/api';
import { useIdentityKey } from '@/features/session';

/** G2 — the disputes about one exchange. Polled, so the manager's decision appears on its own. */
export function useExchangeDisputes(exchangeId: string) {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.exchangeDisputes(who, exchangeId),
    queryFn: ({ signal }) => disputesApi.listExchangeDisputes(identity, exchangeId, signal),
    refetchInterval: 30_000,
  });
}

/** Every write here changes what both the participants and the manager see. */
function useDisputeMutation<Variables, Result>(run: (variables: Variables) => Promise<Result>) {
  const { who } = useIdentityKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: run,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.disputes(who) }),
  });
}

export function useOpenDispute(exchangeId: string) {
  const { identity } = useIdentityKey();
  return useDisputeMutation((reason: string) =>
    disputesApi.openDispute(identity, exchangeId, reason),
  );
}

/** G3 — the manager's list, one page at a time. */
export function useManagedDisputes(filter: DisputeFilter | undefined) {
  const { identity, who } = useIdentityKey();

  return useInfiniteQuery({
    queryKey: queryKeys.managedDisputes(who, filter),
    queryFn: ({ pageParam, signal }) =>
      disputesApi.listManagedDisputes(identity, filter, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useManagedDispute(disputeId: string) {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.managedDispute(who, disputeId),
    queryFn: ({ signal }) => disputesApi.getManagedDispute(identity, disputeId, signal),
  });
}

/**
 * The exchange's chat, read through the dispute. `enabled` stays false until the manager asks for it:
 * the server audits every reading, so it must never happen just because a screen opened. It is not
 * refetched in the background either, for the same reason.
 */
export function useDisputeChat(disputeId: string, enabled: boolean) {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.disputeChat(who, disputeId),
    queryFn: ({ signal }) => disputesApi.readDisputeChat(identity, disputeId, signal),
    enabled,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
}

export function useResolveDispute(disputeId: string) {
  const { identity } = useIdentityKey();
  return useDisputeMutation((resolution: string) =>
    disputesApi.resolveDispute(identity, disputeId, resolution),
  );
}
