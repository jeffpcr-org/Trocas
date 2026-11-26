import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  Exchange,
  ExchangeGroup,
  ReviewExchangeBody,
  ScheduleExchangeBody,
} from '@trocas/contract';
import { exchangesApi, queryKeys, type DevIdentity } from '@/api';
import { useIdentityKey } from '@/features/session';

/** C6 — "Minhas trocas", one page at a time, optionally one group. */
export function useExchanges(group: ExchangeGroup | undefined) {
  const { identity, who } = useIdentityKey();

  return useInfiniteQuery({
    queryKey: queryKeys.exchangesPage(who, group),
    queryFn: ({ pageParam, signal }) =>
      exchangesApi.listExchanges(identity, group, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    // The other person may answer while this is open; a quiet poll keeps the list honest.
    refetchInterval: 15_000,
  });
}

/**
 * One exchange as the caller sees it, including `allowed`. Polled so an answer from the other side
 * (accepted, confirmed, cancelled…) shows up without a manual reload.
 */
export function useExchange(exchangeId: string) {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.exchange(who, exchangeId),
    queryFn: ({ signal }) => exchangesApi.getExchange(identity, exchangeId, signal),
    refetchInterval: 10_000,
  });
}

/**
 * Every write on an exchange has the same shape: send it, then redraw from the exchange the server
 * returns. That answer carries the new `allowed` flags, so there is no client-side guess about what
 * happens next — and a `409` from a race simply reads as "this is no longer possible".
 */
function useExchangeMutation<Variables>(
  exchangeId: string,
  run: (identity: DevIdentity, exchangeId: string, variables: Variables) => Promise<Exchange>,
  options: { readonly affectsReputation?: boolean } = {},
) {
  const { identity, who } = useIdentityKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: Variables) => run(identity, exchangeId, variables),
    onSuccess: async (exchange) => {
      queryClient.setQueryData(queryKeys.exchange(who, exchangeId), exchange);
      const refresh = [
        queryClient.invalidateQueries({ queryKey: queryKeys.exchanges(who) }),
        // A cancelled or completed exchange frees the listing to be requested again, or not.
        queryClient.invalidateQueries({ queryKey: queryKeys.listings(who) }),
      ];
      if (options.affectsReputation === true) {
        // A confirmation completes the exchange and a review changes someone's average: the public
        // profiles and the board's reputation labels are stale.
        refresh.push(queryClient.invalidateQueries({ queryKey: ['resident'] }));
      }
      await Promise.all(refresh);
    },
  });
}

export function useAcceptExchange(exchangeId: string) {
  return useExchangeMutation<void>(exchangeId, (identity, id) =>
    exchangesApi.actOnExchange(identity, id, 'accept'),
  );
}

export function useConfirmExchange(exchangeId: string) {
  return useExchangeMutation<void>(
    exchangeId,
    (identity, id) => exchangesApi.actOnExchange(identity, id, 'confirm'),
    { affectsReputation: true },
  );
}

export function useDeclineExchange(exchangeId: string) {
  return useExchangeMutation<string>(exchangeId, (identity, id, reason) =>
    exchangesApi.declineExchange(identity, id, reason),
  );
}

export function useCancelExchange(exchangeId: string) {
  return useExchangeMutation<string>(exchangeId, (identity, id, reason) =>
    exchangesApi.cancelExchange(identity, id, reason),
  );
}

export function useScheduleExchange(exchangeId: string) {
  return useExchangeMutation<ScheduleExchangeBody>(exchangeId, (identity, id, body) =>
    exchangesApi.scheduleExchange(identity, id, body),
  );
}

export function useReviewExchange(exchangeId: string) {
  return useExchangeMutation<ReviewExchangeBody>(
    exchangeId,
    (identity, id, body) => exchangesApi.reviewExchange(identity, id, body),
    { affectsReputation: true },
  );
}

/** C7. Who set or changed the date and place, and when. Refreshed by every action on the exchange. */
export function useScheduleHistory(exchangeId: string) {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.scheduleHistory(who, exchangeId),
    queryFn: ({ signal }) => exchangesApi.listScheduleHistory(identity, exchangeId, signal),
  });
}

/** C3. The conversation, polled every few seconds: a chat between two neighbours needs no socket. */
export function useMessages(exchangeId: string) {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.messages(who, exchangeId),
    queryFn: ({ signal }) => exchangesApi.listMessages(identity, exchangeId, signal),
    refetchInterval: 5_000,
  });
}

export function useSendMessage(exchangeId: string) {
  const { identity, who } = useIdentityKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: string) => exchangesApi.sendMessage(identity, exchangeId, body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.messages(who, exchangeId) }),
  });
}
