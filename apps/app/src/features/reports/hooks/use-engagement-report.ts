import { useQuery } from '@tanstack/react-query';
import { queryKeys, reportsApi } from '@/api';
import { useIdentityKey } from '@/features/session';
import type { Period } from '../period';

/**
 * F15 — the report for one period. Every fetch is a generated report in the audit log, so it is not
 * refetched behind the manager's back: no polling, no refetch on focus, and a period already seen is
 * served from the cache for five minutes.
 */
export function useEngagementReport(period: Period, enabled: boolean) {
  const { identity, who } = useIdentityKey();

  return useQuery({
    queryKey: queryKeys.engagementReport(who, period.from, period.to),
    queryFn: ({ signal }) => reportsApi.getEngagementReport(identity, period, signal),
    enabled,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
