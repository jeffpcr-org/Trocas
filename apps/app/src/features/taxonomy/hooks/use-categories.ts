import { useQuery } from '@tanstack/react-query';
import { getCategories, queryKeys } from '@/api';
import { useIdentityKey } from '@/features/session';

/** The closed list of categories and skills. Global, so it changes rarely: cached for an hour. */
export function useCategories() {
  const { identity } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: ({ signal }) => getCategories(identity, signal),
    staleTime: 60 * 60_000,
  });
}
