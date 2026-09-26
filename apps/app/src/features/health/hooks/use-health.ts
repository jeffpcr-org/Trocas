import { useQuery } from '@tanstack/react-query';
import { getHealth, queryKeys } from '@/api';

/**
 * The API's health, refreshed every 30 s while the screen is open and whenever the app returns to
 * the foreground (see `AppProviders`).
 *
 * `authMode` from here is what decides whether the development identity selector may exist
 * (RFC §6.3): the app never assumes mock mode on its own.
 */
export function useHealth() {
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: ({ signal }) => getHealth(signal),
    refetchInterval: 30_000,
    staleTime: 10_000,
  });
}
