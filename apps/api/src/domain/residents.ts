import type { PublicResident, SessionContext } from '@trocas/contract';
import type { Database } from '../infra/database.js';
import { errors } from '../infra/errors.js';
import { toPublicResident } from '../output/resident.js';

/**
 * Reading neighbours (F08, RN22).
 *
 * Both functions take the `SessionContext` and use `session.condominiumId` in the `where` clause.
 * Neither accepts a condominium as an argument, and that is not a convenience — a function that
 * could be told which tenant to read is a function that will eventually be called with a value
 * that came from a query string.
 */

const publicResidentSelect = {
  id: true,
  displayName: true,
  active: true,
  unit: {
    select: {
      code: true,
      location: { select: { name: true } },
    },
  },
  profile: { select: { bio: true, showsUnit: true } },
  skills: {
    select: {
      note: true,
      skill: {
        select: {
          id: true,
          slug: true,
          name: true,
          category: { select: { id: true, slug: true, name: true } },
        },
      },
    },
    orderBy: { skill: { name: 'asc' } },
  },
  reviewsReceived: { select: { score: true } },
} as const;

export interface ListResidentsQuery {
  readonly cursor?: string | undefined;
  readonly limit: number;
  readonly skillId?: string | undefined;
}

export interface ResidentsPage {
  readonly items: PublicResident[];
  readonly nextCursor: string | null;
}

export async function listResidents(
  database: Database,
  session: SessionContext,
  query: ListResidentsQuery,
): Promise<ResidentsPage> {
  // The cursor is the one identifier a caller supplies that is not the object being addressed, and it
  // needs its own tenant check. The `where` below keeps any foreign row out of the result, but the
  // cursor still positions the page by the row it names — so a cursor from the other condominium
  // returned a populated page while a cursor naming nothing returned an empty one, and the difference
  // answered "does this id exist somewhere in the system". That is the disclosure a 404 instead of a
  // 403 exists to prevent, arriving through a different parameter. It also paginated by a row the
  // caller cannot see, which is wrong regardless of who is asking.
  if (query.cursor !== undefined) {
    const cursorIsOurs = await database.user.count({
      where: { id: query.cursor, condominiumId: session.condominiumId },
    });
    if (cursorIsOurs === 0) throw errors.invalidCursor();
  }

  // One row more than asked for: its presence is how we know there is a next page, without a second
  // count query that could disagree with this one.
  const rows = await database.user.findMany({
    where: {
      condominiumId: session.condominiumId,
      // "Neighbours", so not the caller.
      id: { not: session.userId },
      ...(query.skillId === undefined ? {} : { skills: { some: { skillId: query.skillId } } }),
    },
    select: publicResidentSelect,
    orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
    take: query.limit + 1,
    ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
  });

  const page = rows.slice(0, query.limit);
  const nextCursor = rows.length > query.limit ? (page.at(-1)?.id ?? null) : null;

  const completed = await countCompletedExchanges(
    database,
    session.condominiumId,
    page.map((row) => row.id),
  );

  return {
    items: page.map((row) => toPublicResident(row, completed.get(row.id) ?? 0)),
    nextCursor,
  };
}

/**
 * One neighbour by id.
 *
 * The tenant filter is part of the same query that fetches the row — not a check afterwards. The
 * two-step version reads more naturally and is wrong: between fetching and comparing there is a
 * branch someone can forget to write, and the failure mode of forgetting is returning another
 * condominium's resident.
 *
 * A row in another condominium is indistinguishable from one that does not exist: both are `404`.
 */
export async function getResident(
  database: Database,
  session: SessionContext,
  residentId: string,
): Promise<PublicResident> {
  const row = await database.user.findFirst({
    where: { id: residentId, condominiumId: session.condominiumId },
    select: publicResidentSelect,
  });

  if (row === null) throw errors.notFound();

  const completed = await countCompletedExchanges(database, session.condominiumId, [row.id]);
  return toPublicResident(row, completed.get(row.id) ?? 0);
}

/**
 * Completed exchanges per resident, for the page being returned.
 *
 * Two grouped queries rather than one count per resident: the N+1 version is invisible with the 60
 * seeded users and unpleasant with a real board.
 */
async function countCompletedExchanges(
  database: Database,
  condominiumId: string,
  userIds: readonly string[],
): Promise<Map<string, number>> {
  const totals = new Map<string, number>();
  if (userIds.length === 0) return totals;

  const ids = [...userIds];
  const [asRequester, asProvider] = await Promise.all([
    database.exchange.groupBy({
      by: ['requesterId'],
      where: { condominiumId, status: 'completed', requesterId: { in: ids } },
      _count: { _all: true },
    }),
    database.exchange.groupBy({
      by: ['providerId'],
      where: { condominiumId, status: 'completed', providerId: { in: ids } },
      _count: { _all: true },
    }),
  ]);

  for (const group of asRequester) {
    totals.set(group.requesterId, (totals.get(group.requesterId) ?? 0) + group._count._all);
  }
  for (const group of asProvider) {
    totals.set(group.providerId, (totals.get(group.providerId) ?? 0) + group._count._all);
  }

  return totals;
}
