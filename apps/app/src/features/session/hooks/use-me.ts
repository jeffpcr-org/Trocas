import { useQuery } from '@tanstack/react-query';
import { getMe, queryKeys } from '@/api';
import { useIdentityKey } from '../SessionProvider';

/** The caller's own session: name, condominium, unit and role. */
export function useMe() {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.me(who),
    queryFn: ({ signal }) => getMe(identity, signal),
    staleTime: 5 * 60_000,
  });
}
