import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateListingBody } from '@trocas/contract';
import { closeListing, createListing, exchangesApi, getListing, queryKeys } from '@/api';
import { useIdentityKey } from '@/features/session';

export function useListing(listingId: string) {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.listing(who, listingId),
    queryFn: ({ signal }) => getListing(identity, listingId, signal),
  });
}

/** F01 / B2. Publishing changes what the board and "Meus anúncios" show, so both are refetched. */
export function useCreateListing() {
  const { identity, who } = useIdentityKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateListingBody) => createListing(identity, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.listings(who) }),
  });
}

/** RN06. Closing is final; the answer replaces the cached listing so the screen redraws at once. */
export function useCloseListing(listingId: string) {
  const { identity, who } = useIdentityKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => closeListing(identity, listingId),
    onSuccess: (listing) => {
      queryClient.setQueryData(queryKeys.listing(who, listingId), listing);
      return queryClient.invalidateQueries({ queryKey: queryKeys.listings(who) });
    },
  });
}

/**
 * F04 / C1. Opens an exchange on the listing. The server decides who the other person is and which
 * side the caller is on; the app only says which listing.
 */
export function useRequestExchange() {
  const { identity, who } = useIdentityKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (listingId: string) => exchangesApi.createExchange(identity, listingId),
    onSuccess: async (exchange) => {
      queryClient.setQueryData(queryKeys.exchange(who, exchange.id), exchange);
      // `canRequest` on the listing flips to false, and the new exchange joins "Minhas trocas".
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.listings(who) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.exchanges(who) }),
      ]);
    },
  });
}
