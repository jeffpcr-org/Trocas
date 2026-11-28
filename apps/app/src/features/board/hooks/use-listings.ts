import { useInfiniteQuery } from '@tanstack/react-query';
import { listListings, queryKeys, type ListingsFilters } from '@/api';
import { useIdentityKey } from '@/features/session';

/**
 * The board, one page at a time (B3). The filters are part of the key, so changing one is a new query
 * with its own cache entry instead of a mutation of the old one.
 */
export function useListings(filters: ListingsFilters) {
  const { identity, who } = useIdentityKey();

  return useInfiniteQuery({
    queryKey: queryKeys.listingsPage(who, filters),
    queryFn: ({ pageParam, signal }) => listListings(identity, filters, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}
