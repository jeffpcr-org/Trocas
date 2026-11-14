import { useQuery } from '@tanstack/react-query';
import { getSeedUsers, queryKeys } from '@/api';

/** The people the development picker offers. Only answers while the API runs in mock mode. */
export function useSeedUsers() {
  return useQuery({
    queryKey: queryKeys.seedUsers,
    queryFn: ({ signal }) => getSeedUsers(signal),
    staleTime: 60_000,
  });
}
