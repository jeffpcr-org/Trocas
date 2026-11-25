import type { CreateNoticeBody, Notice, SessionContext, UpdateNoticeBody } from '@trocas/contract';
import type { Database } from '../infra/database.js';
import { errors } from '../infra/errors.js';
import { toNotice } from '../output/notice.js';
import { requireActiveCaller } from './caller.js';
import { notifyNoticePublished } from './notifications.js';

/**
 * The notice board (F2, RN18, NF07).
 *
 * Reading is open to every resident of the condominium and to nobody else; writing is the manager's.
 * The role is checked by the route before any function here runs. Everything below only has to get the
 * *condominium* right, and does so the same way as every other module: `session.condominiumId` goes
 * in the `where` clause of the query that fetches the row.
 *
 * Publishing and unpublishing are written to the audit log (NF07) in the same transaction as the change
 * itself, so there cannot be a published notice that nobody recorded. The log says that it happened and
 * who did it — never what the notice said.
 */

const noticeSelect = {
  id: true,
  title: true,
  body: true,
  publishedAt: true,
  unpublishedAt: true,
  createdAt: true,
  author: { select: { displayName: true } },
} as const;

export interface NoticesPage {
  readonly items: Notice[];
  readonly nextCursor: string | null;
}

interface PageQuery {
  readonly cursor?: string | undefined;
  readonly limit: number;
}

/** What the residents read: only notices that are up, newest first. */
export async function listPublishedNotices(
  database: Database,
  session: SessionContext,
  query: PageQuery,
): Promise<NoticesPage> {
  return listNotices(database, session, query, { publishedAt: { not: null }, unpublishedAt: null });
}

/** What the manager sees: every notice, published or taken down, newest first. */
export async function listAllNotices(
  database: Database,
  session: SessionContext,
  query: PageQuery,
): Promise<NoticesPage> {
  return listNotices(database, session, query, {});
}

async function listNotices(
  database: Database,
  session: SessionContext,
  query: PageQuery,
  filter: { publishedAt?: { not: null }; unpublishedAt?: null },
): Promise<NoticesPage> {
  if (query.cursor !== undefined) {
    const cursorIsOurs = await database.notice.count({
      where: { id: query.cursor, condominiumId: session.condominiumId },
    });
    if (cursorIsOurs === 0) throw errors.invalidCursor();
  }

  const rows = await database.notice.findMany({
    where: { condominiumId: session.condominiumId, ...filter },
    select: noticeSelect,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: query.limit + 1,
    ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
  });

  const page = rows.slice(0, query.limit);
  return {
    items: page.map(toNotice),
    nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
  };
}

/** F2. Created published: there is no draft step. */
export async function createNotice(
  database: Database,
  session: SessionContext,
  body: CreateNoticeBody,
): Promise<Notice> {
  await requireActiveCaller(database, session);

  const created = await database.$transaction(async (tx) => {
    const notice = await tx.notice.create({
      data: {
        condominiumId: session.condominiumId,
        // The author is the session, never a field of the body.
        authorId: session.userId,
        title: body.title,
        body: body.body,
        publishedAt: new Date(),
      },
      select: noticeSelect,
    });

    await tx.auditLog.create({
      data: {
        condominiumId: session.condominiumId,
        actorId: session.userId,
        action: 'notice_published',
        objectType: 'notice',
        objectId: notice.id,
      },
    });

    return notice;
  });

  // F09: every resident hears about it in the app, not only those who open the notices tab.
  await notifyNoticePublished(database, session, created.id);

  return toNotice(created);
}

/** F2. Fixing a typo in a notice that is up. A notice already taken down stays as it was. */
export async function updateNotice(
  database: Database,
  session: SessionContext,
  noticeId: string,
  patch: UpdateNoticeBody,
): Promise<Notice> {
  await requireActiveCaller(database, session);

  const existing = await database.notice.findFirst({
    where: { id: noticeId, condominiumId: session.condominiumId },
    select: { unpublishedAt: true },
  });
  if (existing === null) throw errors.notFound();
  if (existing.unpublishedAt !== null) {
    throw errors.conflict('A notice that was taken down cannot be edited. Publish a new one.');
  }

  // The tenant and the "still up" condition are in the write itself, so the guarantee does not rest on
  // the read above still being true when the update happens.
  const result = await database.notice.updateMany({
    where: { id: noticeId, condominiumId: session.condominiumId, unpublishedAt: null },
    data: {
      ...(patch.title === undefined ? {} : { title: patch.title }),
      ...(patch.body === undefined ? {} : { body: patch.body }),
    },
  });
  if (result.count === 0) throw errors.conflict('The notice was taken down in the meantime.');

  return getNotice(database, session, noticeId);
}

/** F2. Takes a notice down. Final: there is no republishing. */
export async function unpublishNotice(
  database: Database,
  session: SessionContext,
  noticeId: string,
): Promise<Notice> {
  await requireActiveCaller(database, session);

  await database.$transaction(async (tx) => {
    const existing = await tx.notice.findFirst({
      where: { id: noticeId, condominiumId: session.condominiumId },
      select: { id: true },
    });
    if (existing === null) throw errors.notFound();

    const result = await tx.notice.updateMany({
      where: { id: noticeId, condominiumId: session.condominiumId, unpublishedAt: null },
      data: { unpublishedAt: new Date() },
    });
    if (result.count === 0) throw errors.conflict('That notice is already taken down.');

    await tx.auditLog.create({
      data: {
        condominiumId: session.condominiumId,
        actorId: session.userId,
        action: 'notice_unpublished',
        objectType: 'notice',
        objectId: noticeId,
      },
    });
  });

  return getNotice(database, session, noticeId);
}

async function getNotice(
  database: Database,
  session: SessionContext,
  noticeId: string,
): Promise<Notice> {
  const row = await database.notice.findFirst({
    where: { id: noticeId, condominiumId: session.condominiumId },
    select: noticeSelect,
  });
  if (row === null) throw errors.notFound();
  return toNotice(row);
}
