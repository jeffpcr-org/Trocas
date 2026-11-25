import type { Notification, NotificationKind, SessionContext } from '@trocas/contract';
import type { Database } from '../infra/database.js';
import { errors } from '../infra/errors.js';

/**
 * In-app notifications (F09).
 *
 * Writing: the domain functions that change an exchange or publish a notice call `notify` after their
 * own write succeeds. The payload holds identifiers only (the schema says why).
 *
 * Reading: always `condominiumId` *and* `userId` of the session in the query — a notification is
 * readable by the person it was written for and nobody else, not even the manager.
 */

/** What a notification points at. Identifiers only. */
export interface NotificationPayload {
  readonly exchangeId?: string;
  readonly noticeId?: string;
}

/**
 * Writes one notification for one person. A run of chat messages becomes a single unread
 * `message_received` per exchange, so a lively conversation does not bury everything else.
 */
export async function notify(
  database: Database,
  condominiumId: string,
  userId: string,
  kind: NotificationKind,
  payload: NotificationPayload,
): Promise<void> {
  if (kind === 'message_received' && payload.exchangeId !== undefined) {
    const pending = await database.notification.count({
      where: {
        condominiumId,
        userId,
        kind,
        readAt: null,
        payload: { path: ['exchangeId'], equals: payload.exchangeId },
      },
    });
    if (pending > 0) return;
  }

  const json: { exchangeId?: string; noticeId?: string } = {};
  if (payload.exchangeId !== undefined) json.exchangeId = payload.exchangeId;
  if (payload.noticeId !== undefined) json.noticeId = payload.noticeId;

  await database.notification.create({
    data: { condominiumId, userId, kind, payload: json },
  });
}

/** A new notice reaches every active resident of the condominium except whoever published it. */
export async function notifyNoticePublished(
  database: Database,
  session: SessionContext,
  noticeId: string,
): Promise<void> {
  const residents = await database.user.findMany({
    where: { condominiumId: session.condominiumId, active: true, id: { not: session.userId } },
    select: { id: true },
  });
  if (residents.length === 0) return;

  await database.notification.createMany({
    data: residents.map((resident) => ({
      condominiumId: session.condominiumId,
      userId: resident.id,
      kind: 'notice_published' as const,
      payload: { noticeId },
    })),
  });
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

function mine(session: SessionContext) {
  return { condominiumId: session.condominiumId, userId: session.userId };
}

function readPayload(value: unknown): NotificationPayload {
  if (typeof value !== 'object' || value === null) return {};
  const record = value as { exchangeId?: unknown; noticeId?: unknown };
  return {
    ...(typeof record.exchangeId === 'string' ? { exchangeId: record.exchangeId } : {}),
    ...(typeof record.noticeId === 'string' ? { noticeId: record.noticeId } : {}),
  };
}

interface Row {
  id: string;
  kind: NotificationKind;
  payload: unknown;
  readAt: Date | null;
  createdAt: Date;
}

/**
 * Turns rows into what the app shows, looking the subject and the other person up now. The lookups
 * are filtered by the session's condominium and, for exchanges, by the viewer being a participant —
 * a payload is never trusted to point somewhere the viewer may read.
 */
async function present(
  database: Database,
  session: SessionContext,
  rows: Row[],
): Promise<Notification[]> {
  const payloads = rows.map((row) => readPayload(row.payload));
  const exchangeIds = [...new Set(payloads.flatMap((p) => (p.exchangeId ? [p.exchangeId] : [])))];
  const noticeIds = [...new Set(payloads.flatMap((p) => (p.noticeId ? [p.noticeId] : [])))];

  const exchanges =
    exchangeIds.length === 0
      ? []
      : await database.exchange.findMany({
          where: {
            id: { in: exchangeIds },
            condominiumId: session.condominiumId,
            OR: [{ requesterId: session.userId }, { providerId: session.userId }],
          },
          select: {
            id: true,
            requesterId: true,
            listing: { select: { title: true } },
            requester: { select: { displayName: true } },
            provider: { select: { displayName: true } },
          },
        });
  const notices =
    noticeIds.length === 0
      ? []
      : await database.notice.findMany({
          where: {
            id: { in: noticeIds },
            condominiumId: session.condominiumId,
            publishedAt: { not: null },
            unpublishedAt: null,
          },
          select: { id: true, title: true },
        });

  const exchangeById = new Map(exchanges.map((exchange) => [exchange.id, exchange]));
  const noticeById = new Map(notices.map((notice) => [notice.id, notice]));

  return rows.map((row, index) => {
    const payload = payloads[index] ?? {};
    const exchange =
      payload.exchangeId === undefined ? undefined : exchangeById.get(payload.exchangeId);
    const notice = payload.noticeId === undefined ? undefined : noticeById.get(payload.noticeId);
    const other =
      exchange === undefined
        ? null
        : exchange.requesterId === session.userId
          ? exchange.provider.displayName
          : exchange.requester.displayName;

    return {
      id: row.id,
      kind: row.kind,
      exchangeId: exchange?.id ?? null,
      noticeId: notice?.id ?? null,
      subject: exchange?.listing.title ?? notice?.title ?? null,
      actorName: other,
      read: row.readAt !== null,
      createdAt: row.createdAt.toISOString(),
    };
  });
}

const rowSelect = {
  id: true,
  kind: true,
  payload: true,
  readAt: true,
  createdAt: true,
} as const;

/** The caller's notifications, newest first. */
export async function listNotifications(
  database: Database,
  session: SessionContext,
  query: { cursor?: string | undefined; limit: number },
): Promise<{ items: Notification[]; nextCursor: string | null }> {
  if (query.cursor !== undefined) {
    const cursorIsOurs = await database.notification.count({
      where: { id: query.cursor, ...mine(session) },
    });
    if (cursorIsOurs === 0) throw errors.invalidCursor();
  }

  const rows = await database.notification.findMany({
    where: mine(session),
    select: rowSelect,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: query.limit + 1,
    ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
  });

  const page = rows.slice(0, query.limit);
  return {
    items: await present(database, session, page),
    nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
  };
}

export async function countUnread(
  database: Database,
  session: SessionContext,
): Promise<{ count: number }> {
  const count = await database.notification.count({
    where: { ...mine(session), readAt: null },
  });
  return { count };
}

/** Marks one as read. Someone else's notification answers `404`, like anything else not yours. */
export async function markRead(
  database: Database,
  session: SessionContext,
  notificationId: string,
): Promise<Notification> {
  const row = await database.notification.findFirst({
    where: { id: notificationId, ...mine(session) },
    select: rowSelect,
  });
  if (row === null) throw errors.notFound();

  if (row.readAt === null) {
    const readAt = new Date();
    await database.notification.updateMany({
      where: { id: row.id, ...mine(session), readAt: null },
      data: { readAt },
    });
    row.readAt = readAt;
  }

  const [presented] = await present(database, session, [row]);
  if (presented === undefined) throw errors.notFound();
  return presented;
}

export async function markAllRead(
  database: Database,
  session: SessionContext,
): Promise<{ updated: number }> {
  const result = await database.notification.updateMany({
    where: { ...mine(session), readAt: null },
    data: { readAt: new Date() },
  });
  return { updated: result.count };
}
