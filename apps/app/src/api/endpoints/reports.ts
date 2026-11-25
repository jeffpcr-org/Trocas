import {
  engagementReportResponseSchema,
  type EngagementReport,
  type ReportMonth,
} from '@trocas/contract';
import { apiRequest, type DevIdentity } from '../client';

/** At most this many pages of 100 units — far more than any condominium has. */
const MAX_PAGES = 20;

/**
 * F15 — the engagement report for a period, every unit at once: the screen totals it and the CSV
 * needs all of it. The server audits the first page only, so one report is one line in the log.
 */
export async function getEngagementReport(
  identity: DevIdentity,
  period: { from: ReportMonth; to: ReportMonth },
  signal?: AbortSignal,
): Promise<EngagementReport> {
  let cursor: string | undefined;
  let report: EngagementReport | undefined;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const next = await apiRequest({
      path: '/api/v1/manager/reports/engagement',
      query: { limit: 100, cursor, from: period.from, to: period.to },
      schema: engagementReportResponseSchema,
      identity,
      signal,
    });
    report = report === undefined ? next : { ...next, items: [...report.items, ...next.items] };
    if (next.nextCursor === null) break;
    cursor = next.nextCursor;
  }

  // The loop runs at least once, so the report is always set.
  return { ...(report as EngagementReport), nextCursor: null };
}
