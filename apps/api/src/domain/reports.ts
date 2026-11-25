import type {
  EngagementCounts,
  EngagementReport,
  EngagementReportQuery,
  ReportMonth,
  SessionContext,
} from '@trocas/contract';
import type { Database } from '../infra/database.js';
import { errors } from '../infra/errors.js';

/**
 * The engagement report (epic H, F15).
 *
 * What counts, and when:
 * - a listing is *published* in the month it was created, unless it is still a draft;
 * - an exchange is *completed* in the month of `completedAt`, and it counts for the unit of each
 *   participant (once per unit, if both live in the same one);
 * - a review is *given* in the month it was written, by the author's unit.
 *
 * RN21: only counts leave this module. Chat messages are never read and review comments are never
 * selected — the queries below ask for dates and unit ids and nothing else.
 *
 * Generating the report is audited (`report_generated`). Only the first page writes the entry, so a
 * manager paging through the units leaves one line, not one per page.
 */

/**
 * Brasília time. Brazil has had no daylight saving time since 2019, so a fixed offset is exact, and
 * it is what decides that an exchange completed at 22:00 on 31 March belongs to March.
 */
const BRASILIA_OFFSET_HOURS = -3;

function monthOf(instant: Date): ReportMonth {
  const local = new Date(instant.getTime() + BRASILIA_OFFSET_HOURS * 3_600_000);
  return `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** The first instant of a month in Brasília time, as a UTC `Date`. */
function startOf(month: ReportMonth): Date {
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, monthNumber - 1, 1, -BRASILIA_OFFSET_HOURS));
}

function addMonths(month: ReportMonth, count: number): ReportMonth {
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  const index = year * 12 + (monthNumber - 1) + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** The months of `from..to`, both included, in order. */
export function monthRange(from: ReportMonth, to: ReportMonth): ReportMonth[] {
  const months: ReportMonth[] = [];
  for (let month = from; month <= to; month = addMonths(month, 1)) months.push(month);
  return months;
}

/** Without a period, the report covers the current month and the five before it. */
export const DEFAULT_REPORT_MONTHS = 6;

export function resolvePeriod(
  query: { from?: ReportMonth | undefined; to?: ReportMonth | undefined },
  now: Date = new Date(),
): { from: ReportMonth; to: ReportMonth } {
  const to =
    query.to ??
    (query.from === undefined ? monthOf(now) : addMonths(query.from, DEFAULT_REPORT_MONTHS - 1));
  const from = query.from ?? addMonths(to, -(DEFAULT_REPORT_MONTHS - 1));
  return { from, to };
}

type Tally = Map<string, Map<ReportMonth, EngagementCounts>>;

function bump(tally: Tally, unitId: string, month: ReportMonth, key: keyof EngagementCounts): void {
  const byMonth = tally.get(unitId);
  const counts = byMonth?.get(month);
  if (counts !== undefined) counts[key] += 1;
}

export async function engagementReport(
  database: Database,
  session: SessionContext,
  query: EngagementReportQuery,
): Promise<EngagementReport> {
  const { condominiumId } = session;
  const { from, to } = resolvePeriod(query);
  const months = monthRange(from, to);
  const since = startOf(from);
  const until = startOf(addMonths(to, 1));

  if (query.cursor !== undefined) {
    const cursorIsOurs = await database.unit.count({ where: { id: query.cursor, condominiumId } });
    if (cursorIsOurs === 0) throw errors.invalidCursor();
  }

  const units = await database.unit.findMany({
    where: { condominiumId },
    select: { id: true, code: true, location: { select: { name: true } } },
    orderBy: [{ code: 'asc' }, { id: 'asc' }],
    take: query.limit + 1,
    ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
  });
  const page = units.slice(0, query.limit);
  const unitIds = page.map((unit) => unit.id);

  const tally: Tally = new Map(
    unitIds.map((id) => [
      id,
      new Map(
        months.map((month) => [
          month,
          { listingsPublished: 0, exchangesCompleted: 0, reviewsGiven: 0 },
        ]),
      ),
    ]),
  );

  const [listings, exchanges, reviews] = await Promise.all([
    database.listing.findMany({
      where: {
        condominiumId,
        status: { not: 'draft' },
        createdAt: { gte: since, lt: until },
        author: { unitId: { in: unitIds } },
      },
      select: { createdAt: true, author: { select: { unitId: true } } },
    }),
    database.exchange.findMany({
      where: {
        condominiumId,
        status: 'completed',
        completedAt: { gte: since, lt: until },
        OR: [{ requester: { unitId: { in: unitIds } } }, { provider: { unitId: { in: unitIds } } }],
      },
      select: {
        completedAt: true,
        requester: { select: { unitId: true } },
        provider: { select: { unitId: true } },
      },
    }),
    database.review.findMany({
      where: {
        condominiumId,
        createdAt: { gte: since, lt: until },
        author: { unitId: { in: unitIds } },
      },
      select: { createdAt: true, author: { select: { unitId: true } } },
    }),
  ]);

  for (const listing of listings) {
    bump(tally, listing.author.unitId, monthOf(listing.createdAt), 'listingsPublished');
  }
  for (const exchange of exchanges) {
    if (exchange.completedAt === null) continue;
    const month = monthOf(exchange.completedAt);
    for (const unitId of new Set([exchange.requester.unitId, exchange.provider.unitId])) {
      bump(tally, unitId, month, 'exchangesCompleted');
    }
  }
  for (const review of reviews) {
    bump(tally, review.author.unitId, monthOf(review.createdAt), 'reviewsGiven');
  }

  if (query.cursor === undefined) {
    await database.auditLog.create({
      data: {
        condominiumId,
        actorId: session.userId,
        action: 'report_generated',
        objectType: 'report',
        objectId: 'engagement',
        context: { from, to },
      },
    });
  }

  return {
    from,
    to,
    items: page.map((unit) => {
      const byMonth = tally.get(unit.id) ?? new Map<ReportMonth, EngagementCounts>();
      const rows = months.map((month) => ({
        month,
        ...(byMonth.get(month) ?? { listingsPublished: 0, exchangesCompleted: 0, reviewsGiven: 0 }),
      }));
      return {
        id: unit.id,
        unit: unit.code,
        location: unit.location.name,
        months: rows,
        totals: {
          listingsPublished: rows.reduce((sum, row) => sum + row.listingsPublished, 0),
          exchangesCompleted: rows.reduce((sum, row) => sum + row.exchangesCompleted, 0),
          reviewsGiven: rows.reduce((sum, row) => sum + row.reviewsGiven, 0),
        },
      };
    }),
    nextCursor: units.length > query.limit ? (page.at(-1)?.id ?? null) : null,
  };
}
