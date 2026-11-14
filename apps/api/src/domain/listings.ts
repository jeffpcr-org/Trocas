import type {
  CreateListingBody,
  Listing,
  ListingsListQuery,
  SessionContext,
  UpdateListingBody,
} from '@trocas/contract';
import type { Database } from '../infra/database.js';
import { errors } from '../infra/errors.js';
import { toListing } from '../output/listing.js';
import { callerIsActive, requireActiveCaller } from './caller.js';
import { OPEN_STATUSES } from './exchange-rules.js';

/**
 * The board (epic B, RN04–RN07).
 *
 * Every query carries `session.condominiumId`, and no function here accepts a condominium as an
 * argument: a function that could be told which tenant to read is one that will eventually be called
 * with a value that came from a query string.
 */

const listingSelect = {
  id: true,
  kind: true,
  title: true,
  description: true,
  status: true,
  createdAt: true,
  category: { select: { id: true, slug: true, name: true } },
  author: {
    select: {
      id: true,
      displayName: true,
      active: true,
      unit: { select: { location: { select: { name: true } } } },
      reviewsReceived: { select: { score: true } },
    },
  },
} as const;

export interface ListingsPage {
  readonly items: Listing[];
  readonly nextCursor: string | null;
}

/** Listings in the caller's condominium, newest first (B3), narrowed by search and filters (B4, B5). */
export async function listListings(
  database: Database,
  session: SessionContext,
  query: ListingsListQuery,
): Promise<ListingsPage> {
  // The cursor needs its own tenant check, for the reason spelled out in `listResidents`: a cursor from
  // the other condominium must answer exactly as a cursor naming nothing, or the parameter becomes a
  // way of asking whether an id exists across the boundary.
  if (query.cursor !== undefined) {
    const cursorIsOurs = await database.listing.count({
      where: { id: query.cursor, condominiumId: session.condominiumId },
    });
    if (cursorIsOurs === 0) throw errors.invalidCursor();
  }

  const viewerActive = await callerIsActive(database, session);

  // F03. Prisma cannot filter on an average across a relation, so the qualifying authors are found
  // first with a grouped query and the board is then restricted to them.
  let qualifyingAuthors: string[] | undefined;
  if (query.minRating !== undefined) {
    const groups = await database.review.groupBy({
      by: ['subjectId'],
      where: { condominiumId: session.condominiumId },
      _avg: { score: true },
      having: { score: { _avg: { gte: query.minRating } } },
    });
    qualifyingAuthors = groups.map((group) => group.subjectId);
  }

  const mine = query.mine === true;

  const rows = await database.listing.findMany({
    where: {
      condominiumId: session.condominiumId,
      // The board shows active listings; "mine" also shows the closed ones, because that is where a
      // person looks to see what they ended.
      ...(mine ? { authorId: session.userId } : { status: 'active' as const }),
      ...(query.kind === undefined ? {} : { kind: query.kind }),
      ...(query.categoryId === undefined ? {} : { categoryId: query.categoryId }),
      ...(qualifyingAuthors === undefined ? {} : { authorId: { in: qualifyingAuthors } }),
      ...(query.q === undefined
        ? {}
        : {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' as const } },
              { description: { contains: query.q, mode: 'insensitive' as const } },
            ],
          }),
    },
    select: listingSelect,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: query.limit + 1,
    ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
  });

  const page = rows.slice(0, query.limit);
  const nextCursor = rows.length > query.limit ? (page.at(-1)?.id ?? null) : null;

  const withOpenExchange = await listingsWithMyOpenExchange(
    database,
    session,
    page.map((row) => row.id),
  );

  return {
    items: page.map((row) =>
      toListing(
        row,
        { userId: session.userId, active: viewerActive },
        withOpenExchange.has(row.id),
      ),
    ),
    nextCursor,
  };
}

/**
 * One listing. Another condominium's id is a `404`, the same as an id that does not exist — the tenant
 * filter is in the query that fetches the row, not in a comparison afterwards.
 */
export async function getListing(
  database: Database,
  session: SessionContext,
  listingId: string,
): Promise<Listing> {
  const row = await database.listing.findFirst({
    where: { id: listingId, condominiumId: session.condominiumId },
    select: listingSelect,
  });
  if (row === null) throw errors.notFound();

  const viewerActive = await callerIsActive(database, session);
  const withOpenExchange = await listingsWithMyOpenExchange(database, session, [row.id]);

  return toListing(
    row,
    { userId: session.userId, active: viewerActive },
    withOpenExchange.has(row.id),
  );
}

/** F01 / B2. Created `active`: there is no draft step on the screen yet. */
export async function createListing(
  database: Database,
  session: SessionContext,
  body: CreateListingBody,
): Promise<Listing> {
  await requireActiveCaller(database, session);

  // The taxonomy is global, so no tenant filter — but an id that is not in it is the caller's mistake,
  // and a 422 says so more usefully than a foreign-key violation surfacing as a 500.
  const category = await database.category.findUnique({
    where: { id: body.categoryId },
    select: { id: true },
  });
  if (category === null) throw errors.ruleViolation('That category is not part of the taxonomy.');

  const created = await database.listing.create({
    data: {
      condominiumId: session.condominiumId,
      // The author is the session, never a field of the body (RN04).
      authorId: session.userId,
      categoryId: category.id,
      kind: body.kind,
      title: body.title,
      description: body.description,
      status: 'active',
    },
    select: { id: true },
  });

  return getListing(database, session, created.id);
}

/** B2. Only the author edits, and a closed listing stays as it was closed. */
export async function updateListing(
  database: Database,
  session: SessionContext,
  listingId: string,
  patch: UpdateListingBody,
): Promise<Listing> {
  await requireActiveCaller(database, session);
  await requireOwnOpenListing(database, session, listingId);

  if (patch.categoryId !== undefined) {
    const category = await database.category.findUnique({
      where: { id: patch.categoryId },
      select: { id: true },
    });
    if (category === null) throw errors.ruleViolation('That category is not part of the taxonomy.');
  }

  // `updateMany` with the tenant and author in the filter, so the guarantee does not rest on the read
  // above still being true when the write happens.
  const result = await database.listing.updateMany({
    where: {
      id: listingId,
      condominiumId: session.condominiumId,
      authorId: session.userId,
      status: { not: 'closed' },
    },
    data: {
      ...(patch.title === undefined ? {} : { title: patch.title }),
      ...(patch.description === undefined ? {} : { description: patch.description }),
      ...(patch.categoryId === undefined ? {} : { categoryId: patch.categoryId }),
    },
  });
  if (result.count === 0) throw errors.conflict('The listing was closed in the meantime.');

  return getListing(database, session, listingId);
}

/** B2 / RN06. Closing is final; exchanges already open on it run their course. */
export async function closeListing(
  database: Database,
  session: SessionContext,
  listingId: string,
): Promise<Listing> {
  await requireOwnOpenListing(database, session, listingId);

  const result = await database.listing.updateMany({
    where: {
      id: listingId,
      condominiumId: session.condominiumId,
      authorId: session.userId,
      status: { not: 'closed' },
    },
    data: { status: 'closed', closedAt: new Date() },
  });
  if (result.count === 0) throw errors.conflict('The listing is already closed.');

  return getListing(database, session, listingId);
}

/**
 * Loads a listing for a write. Not found in this condominium is `404`; found but written by someone
 * else is `403`, because the board shows the listing to everyone and its existence is no secret; found
 * and closed is `409`.
 */
async function requireOwnOpenListing(
  database: Database,
  session: SessionContext,
  listingId: string,
): Promise<void> {
  const row = await database.listing.findFirst({
    where: { id: listingId, condominiumId: session.condominiumId },
    select: { authorId: true, status: true },
  });

  if (row === null) throw errors.notFound();
  if (row.authorId !== session.userId) throw errors.forbidden();
  if (row.status === 'closed') throw errors.conflict('The listing is closed.');
}

/** Which of these listings the caller already has a live exchange on, for `canRequest`. */
async function listingsWithMyOpenExchange(
  database: Database,
  session: SessionContext,
  listingIds: readonly string[],
): Promise<Set<string>> {
  if (listingIds.length === 0) return new Set();

  const rows = await database.exchange.findMany({
    where: {
      condominiumId: session.condominiumId,
      listingId: { in: [...listingIds] },
      status: { in: [...OPEN_STATUSES] },
      OR: [{ requesterId: session.userId }, { providerId: session.userId }],
    },
    select: { listingId: true },
  });

  return new Set(rows.map((row) => row.listingId));
}
