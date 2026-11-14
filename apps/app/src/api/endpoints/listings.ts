import {
  listingSchema,
  listingsListResponseSchema,
  type CreateListingBody,
  type Listing,
  type ListingKind,
  type UpdateListingBody,
} from '@trocas/contract';
import { apiRequest, pathSegment, type DevIdentity } from '../client';

export interface ListingsFilters {
  readonly q?: string | undefined;
  readonly kind?: ListingKind | undefined;
  readonly categoryId?: string | undefined;
  readonly minRating?: number | undefined;
  readonly mine?: boolean | undefined;
}

/** `GET /api/v1/listings` — one page of the board. `cursor` comes from the previous page. */
export function listListings(
  identity: DevIdentity,
  filters: ListingsFilters,
  cursor?: string,
  signal?: AbortSignal,
) {
  return apiRequest({
    path: '/api/v1/listings',
    query: {
      limit: 20,
      cursor,
      q: filters.q === undefined || filters.q.trim() === '' ? undefined : filters.q.trim(),
      kind: filters.kind,
      categoryId: filters.categoryId,
      minRating: filters.minRating,
      mine: filters.mine === true ? true : undefined,
    },
    schema: listingsListResponseSchema,
    identity,
    signal,
  });
}

export function getListing(
  identity: DevIdentity,
  listingId: string,
  signal?: AbortSignal,
): Promise<Listing> {
  return apiRequest({
    path: `/api/v1/listings/${pathSegment(listingId)}`,
    schema: listingSchema,
    identity,
    signal,
  });
}

export function createListing(identity: DevIdentity, body: CreateListingBody): Promise<Listing> {
  return apiRequest({
    method: 'POST',
    path: '/api/v1/listings',
    body,
    schema: listingSchema,
    identity,
  });
}

export function updateListing(
  identity: DevIdentity,
  listingId: string,
  body: UpdateListingBody,
): Promise<Listing> {
  return apiRequest({
    method: 'PATCH',
    path: `/api/v1/listings/${pathSegment(listingId)}`,
    body,
    schema: listingSchema,
    identity,
  });
}

export function closeListing(identity: DevIdentity, listingId: string): Promise<Listing> {
  return apiRequest({
    method: 'POST',
    path: `/api/v1/listings/${pathSegment(listingId)}/close`,
    schema: listingSchema,
    identity,
  });
}
