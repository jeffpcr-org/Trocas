import {
  categoriesResponseSchema,
  currentUserSchema,
  ownProfileSchema,
  publicResidentSchema,
  seedUsersResponseSchema,
  type CurrentUser,
  type OwnProfile,
  type PublicResident,
  type SeedUser,
  type TaxonomyCategory,
  type UpdateProfileBody,
} from '@trocas/contract';
import { apiRequest, pathSegment, type DevIdentity } from '../client';

/**
 * The people and taxonomy routes: who is acting, who the neighbours are, and what categories exist.
 * One function per route, each validated against the contract before a screen sees the answer.
 */

/** `GET /api/v1/dev/seed-users` — the persona picker. Exists only while the API runs in mock mode. */
export function getSeedUsers(signal?: AbortSignal): Promise<SeedUser[]> {
  return apiRequest({
    path: '/api/v1/dev/seed-users',
    schema: seedUsersResponseSchema,
    signal,
  });
}

export function getMe(identity: DevIdentity, signal?: AbortSignal): Promise<CurrentUser> {
  return apiRequest({ path: '/api/v1/me', schema: currentUserSchema, identity, signal });
}

export function getOwnProfile(identity: DevIdentity, signal?: AbortSignal): Promise<OwnProfile> {
  return apiRequest({ path: '/api/v1/me/profile', schema: ownProfileSchema, identity, signal });
}

export function updateOwnProfile(
  identity: DevIdentity,
  body: UpdateProfileBody,
): Promise<OwnProfile> {
  return apiRequest({
    method: 'PATCH',
    path: '/api/v1/me/profile',
    body,
    schema: ownProfileSchema,
    identity,
  });
}

export function getResident(
  identity: DevIdentity,
  residentId: string,
  signal?: AbortSignal,
): Promise<PublicResident> {
  return apiRequest({
    path: `/api/v1/residents/${pathSegment(residentId)}`,
    schema: publicResidentSchema,
    identity,
    signal,
  });
}

export function getCategories(
  identity: DevIdentity,
  signal?: AbortSignal,
): Promise<TaxonomyCategory[]> {
  return apiRequest({
    path: '/api/v1/categories',
    schema: categoriesResponseSchema,
    identity,
    signal,
  });
}
