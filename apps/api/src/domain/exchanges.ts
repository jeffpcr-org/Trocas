import type {
  CreateExchangeBody,
  Exchange,
  ExchangeAllowed,
  ExchangeGroup,
  ExchangeMessage,
  ReviewExchangeBody,
  ScheduleChange,
  ScheduleExchangeBody,
  SendMessageBody,
  SessionContext,
} from '@trocas/contract';
import type { Database } from '../infra/database.js';
import { errors } from '../infra/errors.js';
import { toExchange, toMessage } from '../output/exchange.js';
import { inForceAt } from './block-windows.js';
import { notify } from './notifications.js';
import { callerIsActive, requireActiveCaller } from './caller.js';
import {
  allowedActions,
  OPEN_STATUSES,
  REVIEW_EDIT_WINDOW_MS,
  statusAfterConfirmation,
  statusesInGroup,
} from './exchange-rules.js';

/**
 * Exchanges, their chat and their reviews (epics C and D, RN07–RN15).
 *
 * Who may touch an exchange is decided by **relationship**, and the relationship is part of the query
 * that fetches it: the row must be in the caller's condominium *and* the caller must be one of its two
 * participants. Anyone else — a neighbour, the manager, a stranger from the other condominium — gets
 * `404`, indistinguishable from an id that does not exist (RN09). There is deliberately no "403, but it
 * exists" for an exchange: that its conversation exists is itself private.
 *
 * Every transition is a conditional `updateMany` keyed on the status the decision was made against, so
 * two requests racing each other cannot both succeed: the loser updates zero rows and gets `409`.
 */

const partySelect = {
  id: true,
  displayName: true,
  unit: { select: { location: { select: { name: true } } } },
} as const;

function exchangeSelect(userId: string) {
  return {
    id: true,
    status: true,
    scheduledFor: true,
    place: true,
    requesterConfirmedAt: true,
    providerConfirmedAt: true,
    cancellationReason: true,
    cancelledById: true,
    cancelledAt: true,
    completedAt: true,
    createdAt: true,
    updatedAt: true,
    requesterId: true,
    providerId: true,
    listing: { select: { id: true, title: true, kind: true, authorId: true } },
    requester: { select: partySelect },
    provider: { select: partySelect },
    // Only the caller's own review is part of this view.
    reviews: { where: { authorId: userId }, select: { score: true, comment: true } },
  } as const;
}

/** The two-part filter every read and write of an exchange starts from. */
function participantWhere(session: SessionContext, exchangeId?: string) {
  return {
    ...(exchangeId === undefined ? {} : { id: exchangeId }),
    condominiumId: session.condominiumId,
    OR: [{ requesterId: session.userId }, { providerId: session.userId }],
  };
}

export interface ExchangesPage {
  readonly items: Exchange[];
  readonly nextCursor: string | null;
}

/** C6 — "Minhas trocas": the caller's own exchanges, optionally one group of them. */
export async function listExchanges(
  database: Database,
  session: SessionContext,
  query: { cursor?: string | undefined; limit: number; group?: ExchangeGroup | undefined },
): Promise<ExchangesPage> {
  // A cursor must name one of the caller's own exchanges. Anything else — another condominium's row,
  // a neighbour's exchange, a row that does not exist — is the same answer, so the parameter cannot be
  // used to ask whether an id exists.
  if (query.cursor !== undefined) {
    const cursorIsOurs = await database.exchange.count({
      where: participantWhere(session, query.cursor),
    });
    if (cursorIsOurs === 0) throw errors.invalidCursor();
  }

  const active = await callerIsActive(database, session);

  const rows = await database.exchange.findMany({
    where: {
      ...participantWhere(session),
      ...(query.group === undefined ? {} : { status: { in: [...statusesInGroup(query.group)] } }),
    },
    select: exchangeSelect(session.userId),
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    take: query.limit + 1,
    ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
  });

  const page = rows.slice(0, query.limit);
  return {
    items: page.map((row) => toExchange(row, { userId: session.userId, active })),
    nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
  };
}

export async function getExchange(
  database: Database,
  session: SessionContext,
  exchangeId: string,
): Promise<Exchange> {
  const row = await database.exchange.findFirst({
    where: participantWhere(session, exchangeId),
    select: exchangeSelect(session.userId),
  });
  if (row === null) throw errors.notFound();

  const active = await callerIsActive(database, session);
  return toExchange(row, { userId: session.userId, active });
}

/**
 * F04 / C1. Opens an exchange on a listing of someone else.
 *
 * The caller may be on either side of the service. On an *offer* ("sei fazer") the caller asks for the
 * service, so the caller is the requester and the author is the provider. On a *request* ("preciso de")
 * the caller is offering to help, so the caller is the provider and the author is the requester. In both
 * cases the listing's author is the one who answers.
 *
 * Nothing in the body says who the other person is or which condominium this is: both come from the
 * listing, which is fetched with the session's condominium in the same query.
 */
export async function createExchange(
  database: Database,
  session: SessionContext,
  body: CreateExchangeBody,
): Promise<Exchange> {
  await requireActiveCaller(database, session);

  const listing = await database.listing.findFirst({
    where: { id: body.listingId, condominiumId: session.condominiumId },
    select: {
      id: true,
      kind: true,
      status: true,
      authorId: true,
      author: { select: { active: true } },
    },
  });
  if (listing === null) throw errors.notFound();

  // RN07
  if (listing.authorId === session.userId) {
    throw errors.ruleViolation('You cannot start an exchange on your own listing (RN07).');
  }
  // RN06
  if (listing.status !== 'active') {
    throw errors.ruleViolation('That listing is not accepting new requests (RN06).');
  }
  if (!listing.author.active) {
    throw errors.ruleViolation('That resident is no longer active (RN03).');
  }

  // RN12. Managers can suspend new exchanges for a period; nothing opens during it.
  const now = new Date();
  const blocked = await database.blockWindow.count({
    where: { condominiumId: session.condominiumId, ...inForceAt(now) },
  });
  if (blocked > 0) {
    throw errors.ruleViolation('New exchanges are suspended in your condominium right now (RN12).');
  }

  const existing = await database.exchange.count({
    where: {
      ...participantWhere(session),
      listingId: listing.id,
      status: { in: [...OPEN_STATUSES] },
    },
  });
  if (existing > 0) {
    throw errors.conflict('You already have an open exchange on this listing.');
  }

  const iAmRequester = listing.kind === 'offer';

  const created = await database.exchange.create({
    data: {
      condominiumId: session.condominiumId,
      listingId: listing.id,
      requesterId: iAmRequester ? session.userId : listing.authorId,
      providerId: iAmRequester ? listing.authorId : session.userId,
      status: 'requested',
    },
    select: { id: true },
  });

  // F09: the listing's author learns someone wants to trade.
  await notify(database, session.condominiumId, listing.authorId, 'exchange_requested', {
    exchangeId: created.id,
  });

  return getExchange(database, session, created.id);
}

// ---------------------------------------------------------------------------
// Transitions
// ---------------------------------------------------------------------------

type Action = keyof ExchangeAllowed;

interface LoadedExchange {
  readonly id: string;
  readonly status: Exchange['status'];
  readonly requesterId: string;
  readonly providerId: string;
  readonly requesterConfirmedAt: Date | null;
  readonly providerConfirmedAt: Date | null;
  readonly scheduledFor: Date | null;
  readonly place: string | null;
  readonly listingAuthorId: string;
  readonly alreadyReviewed: boolean;
  readonly iAmRequester: boolean;
}

/** Fetches the exchange for a write, as a participant — or throws `404`. */
async function loadForAction(
  database: Database,
  session: SessionContext,
  exchangeId: string,
): Promise<LoadedExchange> {
  const row = await database.exchange.findFirst({
    where: participantWhere(session, exchangeId),
    select: {
      id: true,
      status: true,
      requesterId: true,
      providerId: true,
      requesterConfirmedAt: true,
      providerConfirmedAt: true,
      scheduledFor: true,
      place: true,
      listing: { select: { authorId: true } },
      reviews: { where: { authorId: session.userId }, select: { id: true } },
    },
  });
  if (row === null) throw errors.notFound();

  return {
    id: row.id,
    status: row.status,
    requesterId: row.requesterId,
    providerId: row.providerId,
    requesterConfirmedAt: row.requesterConfirmedAt,
    providerConfirmedAt: row.providerConfirmedAt,
    scheduledFor: row.scheduledFor,
    place: row.place,
    listingAuthorId: row.listing.authorId,
    alreadyReviewed: row.reviews.length > 0,
    iAmRequester: row.requesterId === session.userId,
  };
}

/**
 * Throws unless `action` is allowed, and picks the right status for the refusal: `409` when the
 * exchange is in a state where nobody could do this (or the caller already did), `403` when the state
 * would allow it but not to this person. The exchange is already known to be the caller's, so `403` here
 * leaks nothing.
 */
function assertAllowed(action: Action, row: LoadedExchange, session: SessionContext): void {
  const myConfirmed = row.iAmRequester
    ? row.requesterConfirmedAt !== null
    : row.providerConfirmedAt !== null;

  const allowed = allowedActions({
    status: row.status,
    isListingAuthor: row.listingAuthorId === session.userId,
    myConfirmed,
    alreadyReviewed: row.alreadyReviewed,
    callerActive: true,
  });
  if (allowed[action]) return;

  const permitsSomeone = [true, false].some(
    (isListingAuthor) =>
      allowedActions({
        status: row.status,
        isListingAuthor,
        myConfirmed: false,
        alreadyReviewed: false,
        callerActive: true,
      })[action],
  );

  if (!permitsSomeone) {
    throw errors.conflict(`That is not possible while the exchange is "${row.status}".`);
  }
  if ((action === 'confirm' && myConfirmed) || (action === 'review' && row.alreadyReviewed)) {
    throw errors.conflict(
      action === 'confirm' ? 'You already confirmed this exchange.' : 'You already reviewed it.',
    );
  }
  throw errors.forbidden();
}

/** Applies a transition only if the exchange is still in the status the decision was made against. */
async function transition(
  database: Database,
  session: SessionContext,
  row: LoadedExchange,
  data: Record<string, unknown>,
): Promise<void> {
  const result = await database.exchange.updateMany({
    where: { ...participantWhere(session, row.id), status: row.status },
    data,
  });
  if (result.count === 0) {
    throw errors.conflict('The exchange changed while you were doing this. Reload and try again.');
  }
}

/** The participant who is not the caller: who a notification about the caller's action goes to. */
function otherParticipant(row: LoadedExchange): string {
  return row.iAmRequester ? row.providerId : row.requesterId;
}

/** C2. The listing's author accepts. */
export async function acceptExchange(
  database: Database,
  session: SessionContext,
  exchangeId: string,
): Promise<Exchange> {
  await requireActiveCaller(database, session);
  const row = await loadForAction(database, session, exchangeId);
  assertAllowed('accept', row, session);
  await transition(database, session, row, { status: 'accepted' });
  await notify(database, session.condominiumId, otherParticipant(row), 'exchange_accepted', {
    exchangeId: row.id,
  });
  return getExchange(database, session, exchangeId);
}

/** C2. The listing's author declines, with a reason the other person can read. */
export async function declineExchange(
  database: Database,
  session: SessionContext,
  exchangeId: string,
  reason: string,
): Promise<Exchange> {
  await requireActiveCaller(database, session);
  const row = await loadForAction(database, session, exchangeId);
  assertAllowed('decline', row, session);
  await transition(database, session, row, {
    status: 'declined',
    cancellationReason: reason,
    cancelledById: session.userId,
    cancelledAt: new Date(),
  });
  await notify(database, session.condominiumId, otherParticipant(row), 'exchange_declined', {
    exchangeId: row.id,
  });
  return getExchange(database, session, exchangeId);
}

/** C5 / RN10. Either participant cancels, with a reason, until the service is confirmed. */
export async function cancelExchange(
  database: Database,
  session: SessionContext,
  exchangeId: string,
  reason: string,
): Promise<Exchange> {
  await requireActiveCaller(database, session);
  const row = await loadForAction(database, session, exchangeId);
  assertAllowed('cancel', row, session);
  await transition(database, session, row, {
    status: 'cancelled',
    cancellationReason: reason,
    cancelledById: session.userId,
    cancelledAt: new Date(),
  });
  await notify(database, session.condominiumId, otherParticipant(row), 'exchange_cancelled', {
    exchangeId: row.id,
  });
  return getExchange(database, session, exchangeId);
}

/** C4. When and where. Either participant proposes; the date must be in the future. */
export async function scheduleExchange(
  database: Database,
  session: SessionContext,
  exchangeId: string,
  body: ScheduleExchangeBody,
): Promise<Exchange> {
  await requireActiveCaller(database, session);
  const row = await loadForAction(database, session, exchangeId);
  assertAllowed('schedule', row, session);

  const scheduledFor = new Date(body.scheduledFor);
  if (scheduledFor.getTime() <= Date.now()) {
    throw errors.ruleViolation('The date has to be in the future.');
  }

  const unchanged =
    row.scheduledFor !== null &&
    row.scheduledFor.getTime() === scheduledFor.getTime() &&
    row.place === body.place;

  // C7: the change and its line in the history are one write, so the history never misses a change
  // nor records one that did not happen. Saving the same date and place again changes nothing and
  // records nothing.
  if (!unchanged) {
    await database.$transaction(async (tx) => {
      const result = await tx.exchange.updateMany({
        where: { ...participantWhere(session, row.id), status: row.status },
        data: { status: 'scheduled', scheduledFor, place: body.place },
      });
      if (result.count === 0) {
        throw errors.conflict(
          'The exchange changed while you were doing this. Reload and try again.',
        );
      }
      await tx.exchangeScheduleChange.create({
        data: {
          condominiumId: session.condominiumId,
          exchangeId: row.id,
          authorId: session.userId,
          previousScheduledFor: row.scheduledFor,
          previousPlace: row.place,
          scheduledFor,
          place: body.place,
        },
      });
    });

    // The first scheduling was agreed in the chat; a change to it is news to the other person.
    if (row.scheduledFor !== null) {
      await notify(database, session.condominiumId, otherParticipant(row), 'exchange_rescheduled', {
        exchangeId: row.id,
      });
    }
  }
  return getExchange(database, session, exchangeId);
}

/**
 * C7. Every scheduling and rescheduling of the exchange, oldest first, for its two participants. A
 * neighbour who is not one of them gets `404` (RN09), as for the chat.
 */
export async function listScheduleHistory(
  database: Database,
  session: SessionContext,
  exchangeId: string,
): Promise<{ items: ScheduleChange[] }> {
  const exchange = await database.exchange.findFirst({
    where: participantWhere(session, exchangeId),
    select: { id: true },
  });
  if (exchange === null) throw errors.notFound();

  const rows = await database.exchangeScheduleChange.findMany({
    where: { exchangeId: exchange.id, condominiumId: session.condominiumId },
    select: {
      id: true,
      previousScheduledFor: true,
      previousPlace: true,
      scheduledFor: true,
      place: true,
      createdAt: true,
      author: { select: { id: true, displayName: true } },
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });

  return {
    items: rows.map((row) => ({
      id: row.id,
      previousScheduledFor: row.previousScheduledFor?.toISOString() ?? null,
      previousPlace: row.previousPlace,
      scheduledFor: row.scheduledFor.toISOString(),
      place: row.place,
      byMe: row.author.id === session.userId,
      authorName: row.author.displayName,
      at: row.createdAt.toISOString(),
    })),
  };
}

/**
 * F06 / D1 / RN11. Each participant confirms the service happened. The first confirmation leaves the
 * exchange awaiting the other person; the second completes it.
 */
export async function confirmExchange(
  database: Database,
  session: SessionContext,
  exchangeId: string,
): Promise<Exchange> {
  await requireActiveCaller(database, session);
  const row = await loadForAction(database, session, exchangeId);
  assertAllowed('confirm', row, session);

  const otherConfirmed = row.iAmRequester
    ? row.providerConfirmedAt !== null
    : row.requesterConfirmedAt !== null;
  const next = statusAfterConfirmation(otherConfirmed);
  const now = new Date();

  const result = await database.exchange.updateMany({
    where: {
      ...participantWhere(session, row.id),
      status: row.status,
      // The caller's own confirmation must still be empty: a double tap must not confirm twice.
      ...(row.iAmRequester ? { requesterConfirmedAt: null } : { providerConfirmedAt: null }),
    },
    data: {
      status: next,
      ...(row.iAmRequester ? { requesterConfirmedAt: now } : { providerConfirmedAt: now }),
      ...(next === 'completed' ? { completedAt: now } : {}),
    },
  });
  if (result.count === 0) {
    throw errors.conflict('The exchange changed while you were doing this. Reload and try again.');
  }

  return getExchange(database, session, exchangeId);
}

/**
 * F07 / D2 / RN13–RN15. Only a participant of a *completed* exchange reviews, once, and never
 * themselves: the subject is always the other participant, so there is no field to get wrong.
 */
export async function reviewExchange(
  database: Database,
  session: SessionContext,
  exchangeId: string,
  body: ReviewExchangeBody,
): Promise<Exchange> {
  await requireActiveCaller(database, session);
  const row = await loadForAction(database, session, exchangeId);
  assertAllowed('review', row, session);

  try {
    await database.review.create({
      data: {
        condominiumId: session.condominiumId,
        exchangeId: row.id,
        authorId: session.userId,
        subjectId: row.iAmRequester ? row.providerId : row.requesterId,
        score: body.score,
        comment: body.comment ?? null,
        editableUntil: new Date(Date.now() + REVIEW_EDIT_WINDOW_MS),
      },
    });
  } catch (error) {
    // The unique (exchange, author) is the real guard — it holds even when two requests race.
    if ((error as { code?: string }).code === 'P2002') {
      throw errors.conflict('You already reviewed this exchange.');
    }
    throw error;
  }

  // The review's score and text stay with the review; the notification only says there is one.
  await notify(database, session.condominiumId, otherParticipant(row), 'review_received', {
    exchangeId: row.id,
  });

  return getExchange(database, session, exchangeId);
}

// ---------------------------------------------------------------------------
// Chat (C3, RN09)
// ---------------------------------------------------------------------------

const MESSAGE_LIMIT = 200;

/** The conversation, oldest first. Only the two participants can read it (RN09). */
export async function listMessages(
  database: Database,
  session: SessionContext,
  exchangeId: string,
): Promise<{ items: ExchangeMessage[] }> {
  // The participant filter is part of this query, so a non-participant gets `404` before any message
  // is read.
  const exchange = await database.exchange.findFirst({
    where: participantWhere(session, exchangeId),
    select: { id: true },
  });
  if (exchange === null) throw errors.notFound();

  const rows = await database.exchangeMessage.findMany({
    where: { exchangeId: exchange.id, condominiumId: session.condominiumId },
    select: {
      id: true,
      body: true,
      createdAt: true,
      author: { select: { id: true, displayName: true } },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: MESSAGE_LIMIT,
  });

  return { items: rows.reverse().map((row) => toMessage(row, session.userId)) };
}

export async function sendMessage(
  database: Database,
  session: SessionContext,
  exchangeId: string,
  body: SendMessageBody,
): Promise<ExchangeMessage> {
  await requireActiveCaller(database, session);
  const row = await loadForAction(database, session, exchangeId);
  assertAllowed('message', row, session);

  const created = await database.exchangeMessage.create({
    data: {
      condominiumId: session.condominiumId,
      exchangeId: row.id,
      authorId: session.userId,
      body: body.body,
    },
    select: {
      id: true,
      body: true,
      createdAt: true,
      author: { select: { id: true, displayName: true } },
    },
  });

  // Never the message itself: the notification points at the exchange, where the chat's own rule
  // decides who reads it (RN09).
  await notify(database, session.condominiumId, otherParticipant(row), 'message_received', {
    exchangeId: row.id,
  });

  return toMessage(created, session.userId);
}
