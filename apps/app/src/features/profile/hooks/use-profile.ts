import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateProfileBody } from '@trocas/contract';
import { getOwnProfile, getResident, queryKeys, updateOwnProfile } from '@/api';
import { useIdentityKey } from '@/features/session';

/** A neighbour's public profile (T-A03): name, location, skills, reputation. Nothing personal. */
export function useResident(residentId: string, options: { readonly enabled?: boolean } = {}) {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.resident(who, residentId),
    queryFn: ({ signal }) => getResident(identity, residentId, signal),
    enabled: options.enabled ?? true,
  });
}

/** The caller's own editable profile (T-A02). */
export function useOwnProfile() {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.ownProfile(who),
    queryFn: ({ signal }) => getOwnProfile(identity, signal),
  });
}

/**
 * Saves the profile. The answer is the profile as it now stands, and it replaces the cache directly;
 * the caller's public profile and the board (which carries the author's name) are refetched.
 */
export function useUpdateProfile() {
  const { identity, who } = useIdentityKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdateProfileBody) => updateOwnProfile(identity, body),
    onSuccess: async (profile) => {
      queryClient.setQueryData(queryKeys.ownProfile(who), profile);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.me(who) }),
        queryClient.invalidateQueries({ queryKey: ['resident'] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.listings(who) }),
      ]);
    },
  });
}
