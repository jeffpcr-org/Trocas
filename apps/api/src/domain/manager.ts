import type { LogExchange, RankingEntry, RankingQuery, SessionContext } from '@trocas/contract';
import type { Database } from '../infra/database.js';
import { errors } from '../infra/errors.js';
import { statusesInGroup } from './exchange-rules.js';
import { calculateReputation } from './reputation.js';
import { periodStart, tally, topRanked } from './ranking.js';

/**
 * What the manager sees of the condominium (epic F): who is active, and what is happening.
 *
 * Both functions take the `SessionContext` and filter by `session.condominiumId` in the same query
 * that reads the rows. The role check lives in the route, before any of this runs; what is enforced
 * here is the other half of RFC §8.1 — *which condominium* — because a manager is not a global
 * administrator (RN02).
 *
 * Neither function reads a message, a refusal reason or a review text. The panel works from states,
 * dates and counts, which is exactly the line RN09 and RN21 draw.
 */

const partySelect = {
  id: true,
  displayName: true,
  unit: { select: { location: { select: { name: true } } } },
} as const;

/** F1 — the most active residents in a period, by exchanges completed. */
export async function getRanking(
  database: Database,
  session: SessionContext,
  query: RankingQuery,
): Promise<{ period: RankingQuery['period']; items: RankingEntry[] }> {
  const since = periodStart(query.period, new Date());
  const where = {
    condominiumId: session.condominiumId,
    status: 'completed' as const,
    ...(since === null ? {} : { completedAt: { gte: since } }),
  };

  // Two grouped queries, one per side of the exchange, summed afterwards. An exchange counts for both
  // of its participants.
  const [asRequester, asProvider] = await Promise.all([
    database.exchange.groupBy({ by: ['requesterId'], where, _count: { _all: true } }),
    database.exchange.groupBy({ by: ['providerId'], where, _count: { _all: true } }),
  ]);

  const counts = tally([
    ...asRequester.map((group) => ({ userId: group.requesterId, count: group._count._all })),
    ...asProvider.map((group) => ({ userId: group.providerId, count: group._count._all })),
  ]);

  const people = await database.user.findMany({
    where: { id: { in: [...counts.keys()] }, condominiumId: session.condominiumId },
    select: partySelect,
  });
  const byId = new Map(people.map((person) => [person.id, person]));
  const names = new Map(people.map((person) => [person.id, person.displayName]));

  const ranked = topRanked(counts, names, query.limit).filter((entry) => byId.has(entry.userId));

  const reviews = await database.review.findMany({
    where: {
      condominiumId: session.condominiumId,
      subjectId: { in: ranked.map((entry) => entry.userId) },
    },
    select: { subjectId: true, score: true },
  });
  const scoresBySubject = new Map<string, number[]>();
  for (const review of reviews) {
    scoresBySubject.set(review.subjectId, [
      ...(scoresBySubject.get(review.subjectId) ?? []),
      review.score,
    ]);
  }

  return {
    period: query.period,
    items: ranked.flatMap((entry) => {
      const person = byId.get(entry.userId);
      if (person === undefined) return [];
      return [
        {
          id: person.id,
          displayName: person.displayName,
          location: person.unit.location.name,
          completedExchanges: entry.count,
          reputation: calculateReputation(scoresBySubject.get(person.id) ?? []),
        },
      ];
    }),
  };
}

export interface LogPage {
  readonly items: LogExchange[];
  readonly nextCursor: string | null;
}

/** F3 — every exchange of the condominium with its state and dates, newest activity first. */
export async function listLogExchanges(
  database: Database,
  session: SessionContext,
  query: {
    cursor?: string | undefined;
    limit: number;
    group?: 'requested' | 'in_progress' | 'completed' | 'closed' | undefined;
  },
): Promise<LogPage> {
  // The cursor needs its own tenant check, for the reason spelled out in `listResidents`: one that names
  // a row of another condominium must answer exactly as one that names nothing.
  if (query.cursor !== undefined) {
    const cursorIsOurs = await database.exchange.count({
      where: { id: query.cursor, condominiumId: session.condominiumId },
    });
    if (cursorIsOurs === 0) throw errors.invalidCursor();
  }

  const rows = await database.exchange.findMany({
    where: {
      condominiumId: session.condominiumId,
      ...(query.group === undefined ? {} : { status: { in: [...statusesInGroup(query.group)] } }),
    },
    select: {
      id: true,
      status: true,
      scheduledFor: true,
      completedAt: true,
      createdAt: true,
      updatedAt: true,
      listing: { select: { id: true, title: true, kind: true } },
      requester: { select: partySelect },
      provider: { select: partySelect },
    },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    take: query.limit + 1,
    ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
  });

  const page = rows.slice(0, query.limit);

  return {
    items: page.map((row) => ({
      id: row.id,
      status: row.status,
      listing: { id: row.listing.id, title: row.listing.title, kind: row.listing.kind },
      requester: {
        id: row.requester.id,
        displayName: row.requester.displayName,
        location: row.requester.unit.location.name,
      },
      provider: {
        id: row.provider.id,
        displayName: row.provider.displayName,
        location: row.provider.unit.location.name,
      },
      scheduledFor: row.scheduledFor?.toISOString() ?? null,
      completedAt: row.completedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
  };
}
