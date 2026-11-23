import type { BlockWindow, CreateBlockWindowBody, SessionContext } from '@trocas/contract';
import type { Database } from '../infra/database.js';
import { errors } from '../infra/errors.js';
import { toBlockWindow } from '../output/block-window.js';
import { requireActiveCaller } from './caller.js';

/**
 * Block windows (F13, RN12, RN19, NF07).
 *
 * The manager suspends new exchanges for a period; residents read why and until when. The role is
 * checked by the route before anything here runs, so these functions only have to get the
 * *condominium* right — and they do it the same way as every other module: `session.condominiumId`
 * is in the `where` clause of the query that reads or writes the row.
 *
 * Opening and closing a window are written to the audit log in the same transaction as the change.
 * The log records that it happened and who did it, not the reason text.
 */

const blockWindowSelect = {
  id: true,
  reason: true,
  startsAt: true,
  endsAt: true,
  closedAt: true,
  createdAt: true,
  createdBy: { select: { displayName: true } },
} as const;

export interface BlockWindowsPage {
  readonly items: BlockWindow[];
  readonly nextCursor: string | null;
}

interface PageQuery {
  readonly cursor?: string | undefined;
  readonly limit: number;
}

/**
 * The condition for "this window is in force at `now`": started, not past its end, not closed.
 * The one definition, used by the exchange guard (RN12) and by the listing below.
 */
export function inForceAt(now: Date) {
  return { startsAt: { lte: now }, endsAt: { gt: now }, closedAt: null } as const;
}

/** What residents read: windows in force or still to come, soonest first. */
export async function listUpcomingBlockWindows(
  database: Database,
  session: SessionContext,
  query: PageQuery,
): Promise<BlockWindowsPage> {
  const now = new Date();
  return listBlockWindows(
    database,
    session,
    query,
    now,
    { endsAt: { gt: now }, closedAt: null },
    'asc',
  );
}

/** What the manager sees: every window, newest first. */
export async function listAllBlockWindows(
  database: Database,
  session: SessionContext,
  query: PageQuery,
): Promise<BlockWindowsPage> {
  return listBlockWindows(database, session, query, new Date(), {}, 'desc');
}

async function listBlockWindows(
  database: Database,
  session: SessionContext,
  query: PageQuery,
  now: Date,
  filter: { endsAt?: { gt: Date }; closedAt?: null },
  order: 'asc' | 'desc',
): Promise<BlockWindowsPage> {
  if (query.cursor !== undefined) {
    const cursorIsOurs = await database.blockWindow.count({
      where: { id: query.cursor, condominiumId: session.condominiumId },
    });
    if (cursorIsOurs === 0) throw errors.invalidCursor();
  }

  const rows = await database.blockWindow.findMany({
    where: { condominiumId: session.condominiumId, ...filter },
    select: blockWindowSelect,
    orderBy: [{ startsAt: order }, { id: order }],
    take: query.limit + 1,
    ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
  });

  const page = rows.slice(0, query.limit);
  return {
    items: page.map((row) => toBlockWindow(row, now)),
    nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
  };
}

/** F13. Opens a window. It may start now or later, but it must end in the future. */
export async function createBlockWindow(
  database: Database,
  session: SessionContext,
  body: CreateBlockWindowBody,
): Promise<BlockWindow> {
  await requireActiveCaller(database, session);

  const now = new Date();
  const startsAt = new Date(body.startsAt);
  const endsAt = new Date(body.endsAt);

  if (endsAt.getTime() <= now.getTime()) {
    throw errors.ruleViolation('A block window must end in the future.');
  }

  const created = await database.$transaction(async (tx) => {
    // Two windows covering the same moment would leave residents reading two reasons for one pause,
    // and closing one would not lift it. A window that overlaps an open one is refused.
    const overlapping = await tx.blockWindow.count({
      where: {
        condominiumId: session.condominiumId,
        closedAt: null,
        endsAt: { gt: startsAt > now ? startsAt : now },
        startsAt: { lt: endsAt },
      },
    });
    if (overlapping > 0) {
      throw errors.conflict('Another block window already covers part of that period.');
    }

    const window = await tx.blockWindow.create({
      data: {
        condominiumId: session.condominiumId,
        // The author is the session, never a field of the body.
        createdById: session.userId,
        startsAt,
        endsAt,
        reason: body.reason,
      },
      select: blockWindowSelect,
    });

    await tx.auditLog.create({
      data: {
        condominiumId: session.condominiumId,
        actorId: session.userId,
        action: 'block_window_opened',
        objectType: 'block_window',
        objectId: window.id,
      },
    });

    return window;
  });

  return toBlockWindow(created, now);
}

/** F13. Ends a window early, or calls off one that has not started. Final. */
export async function closeBlockWindow(
  database: Database,
  session: SessionContext,
  windowId: string,
): Promise<BlockWindow> {
  await requireActiveCaller(database, session);
  const now = new Date();

  await database.$transaction(async (tx) => {
    const existing = await tx.blockWindow.findFirst({
      where: { id: windowId, condominiumId: session.condominiumId },
      select: { id: true },
    });
    if (existing === null) throw errors.notFound();

    // The tenant and "still open" are in the write itself, so two managers closing at once cannot
    // both succeed.
    const result = await tx.blockWindow.updateMany({
      where: {
        id: windowId,
        condominiumId: session.condominiumId,
        closedAt: null,
        endsAt: { gt: now },
      },
      data: { closedAt: now },
    });
    if (result.count === 0) throw errors.conflict('That block window has already ended.');

    await tx.auditLog.create({
      data: {
        condominiumId: session.condominiumId,
        actorId: session.userId,
        action: 'block_window_closed',
        objectType: 'block_window',
        objectId: windowId,
      },
    });
  });

  const row = await database.blockWindow.findFirst({
    where: { id: windowId, condominiumId: session.condominiumId },
    select: blockWindowSelect,
  });
  if (row === null) throw errors.notFound();
  return toBlockWindow(row, now);
}
