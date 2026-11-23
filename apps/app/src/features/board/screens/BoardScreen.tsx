import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { AppHeader, ResponsiveGrid, Screen, Stack } from '@/components/layout';
import { Button, EmptyState, ErrorState, LoadingState, Text } from '@/components/ui';
import { BlockWindowBanner, useUpcomingBlockWindows } from '@/features/block-windows';
import { useCategories } from '@/features/taxonomy';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { messageForError, strings } from '@/i18n';
import {
  FilterBar,
  hasActiveFilters,
  NO_FILTERS,
  type BoardFilters,
} from '../components/FilterBar';
import { ListingCard } from '../components/ListingCard';
import { useListings } from '../hooks/use-listings';

/**
 * The board (T-B01, T-B04): what the neighbours offer and ask for, with search and filters.
 *
 * Everything shown comes from the API already scoped to the caller's condominium and already filtered;
 * this screen only builds the query. The search text is debounced so typing does not fire a request
 * per key.
 */
export function BoardScreen() {
  const router = useRouter();
  const [filters, setFilters] = useState<BoardFilters>(NO_FILTERS);
  const search = useDebouncedValue(filters.search);
  const categories = useCategories();

  const query = useMemo(
    () => ({
      q: search,
      kind: filters.kind,
      categoryId: filters.categoryId,
      minRating: filters.minRating,
      mine: filters.mine,
    }),
    [search, filters.kind, filters.categoryId, filters.minRating, filters.mine],
  );
  const listings = useListings(query);
  const items = listings.data?.pages.flatMap((page) => page.items) ?? [];
  // A pause in force, or the next one announced: residents read it before they look for a trade.
  const blockWindows = useUpcomingBlockWindows();
  const nextWindow = blockWindows.data?.items[0];

  return (
    <Screen header={<AppHeader />}>
      <Stack gap="sm">
        <Text variant="title">{strings.board.title}</Text>
        <Button
          label={strings.board.newListing}
          fullWidth
          onPress={() => router.push('/listing/new')}
        />
      </Stack>

      {nextWindow === undefined ? null : <BlockWindowBanner window={nextWindow} />}

      <FilterBar filters={filters} categories={categories.data ?? []} onChange={setFilters} />

      {listings.isPending ? <LoadingState /> : null}

      {listings.isError ? (
        <ErrorState
          message={messageForError(listings.error)}
          onRetry={() => void listings.refetch()}
        />
      ) : null}

      {listings.isSuccess && items.length === 0 ? (
        <EmptyState
          title={strings.board.emptyTitle}
          body={filters.mine ? strings.board.emptyMine : strings.board.emptyBody}
          {...(hasActiveFilters(filters)
            ? { actionLabel: strings.board.clearFilters, onAction: () => setFilters(NO_FILTERS) }
            : {})}
        />
      ) : null}

      <ResponsiveGrid columns={{ compact: 1, medium: 1, expanded: 2 }}>
        {items.map((listing) => (
          <ListingCard
            key={listing.id}
            listing={listing}
            onPress={() => router.push({ pathname: '/listing/[id]', params: { id: listing.id } })}
          />
        ))}
      </ResponsiveGrid>

      {listings.hasNextPage ? (
        <Button
          label={strings.common.loadMore}
          variant="secondary"
          loading={listings.isFetchingNextPage}
          onPress={() => void listings.fetchNextPage()}
        />
      ) : null}
    </Screen>
  );
}
