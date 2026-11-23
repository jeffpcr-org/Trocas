import {
  DISPUTABLE_EXCHANGE_STATUSES,
  PENDING_DISPUTE_STATUSES,
  type Dispute,
  type DisputeFilter,
  type ExchangeMessage,
  type ManagedDispute,
  type OpenDisputeBody,
  type ResolveDisputeBody,
  type SessionContext,
} from '@trocas/contract';
import type { Database } from '../infra/database.js';
import { errors } from '../infra/errors.js';
import { toMessage } from '../output/exchange.js';
import { requireActiveCaller } from './caller.js';

/**
 * Disputes (F14, RN09, RN20, NF07).
 *
 * A participant opens one; the manager reads it and records a decision. Every function filters by
 * `session.condominiumId` in the query that reads the row, and the participant functions also require
 * the caller to be one of the exchange's two people — a neighbour who is not gets `404`, exactly as for
 * the exchange itself.
 *
 * The chat of an exchange is private to its participants. The manager reaches it only through a
 * dispute that is still being handled, and every reading is written to the audit log in the same
 * transaction — that a reading happened and who did it, never what was read.
 */

const partySelect = {
  id: true,
  displayName: true,
  unit: { select: { location: { select: { name: true } } } },
} as const;

const managedSelect = {
  id: true,
  status: true,
  reason: true,
  resolution: true,
  resolvedAt: true,
  createdAt: true,
  updatedAt: true,
  openedBy: { select: partySelect },
  resolvedBy: { select: { displayName: true } },
  exchange: {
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
  },
} as const;

interface PartyRow {
  id: string;
  displayName: string;
  unit: { location: { name: string } };
}

function toParty(row: PartyRow) {
  return { id: row.id, displayName: row.displayName, location: row.unit.location.name };
}

interface ManagedRow {
  id: string;
  status: ManagedDispute['status'];
  reason: string;
  resolution: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  openedBy: PartyRow;
  resolvedBy: { displayName: string } | null;
  exchange: {
    id: string;
    status: ManagedDispute['exchange']['status'];
    scheduledFor: Date | null;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    listing: { id: string; title: string; kind: ManagedDispute['exchange']['listing']['kind'] };
    requester: PartyRow;
    provider: PartyRow;
  };
}

/** An allowlist, like every other output (RFC §12). No message, no review, no refusal reason. */
function toManagedDispute(row: ManagedRow): ManagedDispute {
  return {
    id: row.id,
    status: row.status,
    reason: row.reason,
    openedBy: toParty(row.openedBy),
    exchange: {
      id: row.exchange.id,
      status: row.exchange.status,
      listing: {
        id: row.exchange.listing.id,
        title: row.exchange.listing.title,
        kind: row.exchange.listing.kind,
      },
      requester: toParty(row.exchange.requester),
      provider: toParty(row.exchange.provider),
      scheduledFor: row.exchange.scheduledFor?.toISOString() ?? null,
      completedAt: row.exchange.completedAt?.toISOString() ?? null,
      createdAt: row.exchange.createdAt.toISOString(),
      updatedAt: row.exchange.updatedAt.toISOString(),
    },
    resolution: row.resolution,
    resolvedByName: row.resolvedBy?.displayName ?? null,
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

interface ParticipantRow {
  id: string;
  exchangeId: string;
  status: Dispute['status'];
  reason: string;
  openedById: string;
  resolution: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
}

const participantSelect = {
  id: true,
  exchangeId: true,
  status: true,
  reason: true,
  openedById: true,
  resolution: true,
  resolvedAt: true,
  createdAt: true,
} as const;

function toDispute(row: ParticipantRow, viewerId: string): Dispute {
  return {
    id: row.id,
    exchangeId: row.exchangeId,
    status: row.status,
    reason: row.reason,
    openedByMe: row.openedById === viewerId,
    resolution: row.resolution,
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** The exchange, if the caller is one of its participants; `404` otherwise, including across tenants. */
async function participantExchange(
  database: Database,
  session: SessionContext,
  exchangeId: string,
) {
  const exchange = await database.exchange.findFirst({
    where: {
      id: exchangeId,
      condominiumId: session.condominiumId,
      OR: [{ requesterId: session.userId }, { providerId: session.userId }],
    },
    select: { id: true, status: true },
  });
  if (exchange === null) throw errors.notFound();
  return exchange;
}

// ---------------------------------------------------------------------------
// Participants (G2)
// ---------------------------------------------------------------------------

/** The disputes about one exchange, as either participant sees them, newest first. */
export async function listExchangeDisputes(
  database: Database,
  session: SessionContext,
  exchangeId: string,
): Promise<{ items: Dispute[] }> {
  const exchange = await participantExchange(database, session, exchangeId);

  const rows = await database.dispute.findMany({
    where: { exchangeId: exchange.id, condominiumId: session.condominiumId },
    select: participantSelect,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });

  return { items: rows.map((row) => toDispute(row, session.userId)) };
}

/** G2 (RN20). Only a participant, only once something was agreed, one pending dispute at a time. */
export async function openDispute(
  database: Database,
  session: SessionContext,
  exchangeId: string,
  body: OpenDisputeBody,
): Promise<Dispute> {
  await requireActiveCaller(database, session);
  const exchange = await participantExchange(database, session, exchangeId);

  if (!(DISPUTABLE_EXCHANGE_STATUSES as readonly string[]).includes(exchange.status)) {
    throw errors.ruleViolation(
      'A dispute can only be opened once the exchange has been accepted (RN20).',
    );
  }

  const pending = await database.dispute.count({
    where: {
      exchangeId: exchange.id,
      condominiumId: session.condominiumId,
      status: { in: [...PENDING_DISPUTE_STATUSES] },
    },
  });
  if (pending > 0) {
    throw errors.conflict('This exchange already has a dispute waiting for the manager.');
  }

  const created = await database.dispute.create({
    data: {
      condominiumId: session.condominiumId,
      exchangeId: exchange.id,
      // The author is the session, never a field of the body.
      openedById: session.userId,
      reason: body.reason,
    },
    select: participantSelect,
  });

  return toDispute(created, session.userId);
}

// ---------------------------------------------------------------------------
// The manager (G3)
// ---------------------------------------------------------------------------

export interface ManagedDisputesPage {
  readonly items: ManagedDispute[];
  readonly nextCursor: string | null;
}

/** The condominium's disputes, newest first, optionally only pending or only resolved ones. */
export async function listManagedDisputes(
  database: Database,
  session: SessionContext,
  query: { cursor?: string | undefined; limit: number; status?: DisputeFilter | undefined },
): Promise<ManagedDisputesPage> {
  if (query.cursor !== undefined) {
    const cursorIsOurs = await database.dispute.count({
      where: { id: query.cursor, condominiumId: session.condominiumId },
    });
    if (cursorIsOurs === 0) throw errors.invalidCursor();
  }

  const statusFilter =
    query.status === undefined
      ? {}
      : query.status === 'pending'
        ? { status: { in: [...PENDING_DISPUTE_STATUSES] } }
        : { status: 'resolved' as const };

  const rows = await database.dispute.findMany({
    where: { condominiumId: session.condominiumId, ...statusFilter },
    select: managedSelect,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: query.limit + 1,
    ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
  });

  const page = rows.slice(0, query.limit);
  return {
    items: page.map(toManagedDispute),
    nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
  };
}

export async function getManagedDispute(
  database: Database,
  session: SessionContext,
  disputeId: string,
): Promise<ManagedDispute> {
  const row = await database.dispute.findFirst({
    where: { id: disputeId, condominiumId: session.condominiumId },
    select: managedSelect,
  });
  if (row === null) throw errors.notFound();
  return toManagedDispute(row);
}

const MESSAGE_LIMIT = 200;

/**
 * G3. The exchange's chat, read by the manager from inside a dispute still being handled (RN09).
 *
 * Audited on every reading, in the same transaction as the read. The first reading also moves the
 * dispute from `open` to `in_mediation`, so the participants can tell the manager has picked it up.
 */
export async function readDisputeChat(
  database: Database,
  session: SessionContext,
  disputeId: string,
): Promise<{ items: ExchangeMessage[] }> {
  return database.$transaction(async (tx) => {
    const dispute = await tx.dispute.findFirst({
      where: { id: disputeId, condominiumId: session.condominiumId },
      select: { id: true, exchangeId: true, status: true },
    });
    if (dispute === null) throw errors.notFound();
    if (!(PENDING_DISPUTE_STATUSES as readonly string[]).includes(dispute.status)) {
      throw errors.conflict('The chat can only be read while the dispute is being handled.');
    }

    await tx.dispute.updateMany({
      where: { id: dispute.id, condominiumId: session.condominiumId, status: 'open' },
      data: { status: 'in_mediation' },
    });

    await tx.auditLog.create({
      data: {
        condominiumId: session.condominiumId,
        actorId: session.userId,
        action: 'dispute_chat_accessed',
        objectType: 'dispute',
        objectId: dispute.id,
      },
    });

    const rows = await tx.exchangeMessage.findMany({
      where: { exchangeId: dispute.exchangeId, condominiumId: session.condominiumId },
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
  });
}

/** G3 (RN20). The decision and its justification. Final, and audited. */
export async function resolveDispute(
  database: Database,
  session: SessionContext,
  disputeId: string,
  body: ResolveDisputeBody,
): Promise<ManagedDispute> {
  await requireActiveCaller(database, session);

  await database.$transaction(async (tx) => {
    const existing = await tx.dispute.findFirst({
      where: { id: disputeId, condominiumId: session.condominiumId },
      select: { id: true },
    });
    if (existing === null) throw errors.notFound();

    // The tenant and "still pending" are in the write itself, so two managers deciding at once
    // cannot both succeed.
    const result = await tx.dispute.updateMany({
      where: {
        id: disputeId,
        condominiumId: session.condominiumId,
        status: { in: [...PENDING_DISPUTE_STATUSES] },
      },
      data: {
        status: 'resolved',
        resolution: body.resolution,
        // The resolver is the session, never a field of the body.
        resolvedById: session.userId,
        resolvedAt: new Date(),
      },
    });
    if (result.count === 0) throw errors.conflict('That dispute has already been resolved.');

    await tx.auditLog.create({
      data: {
        condominiumId: session.condominiumId,
        actorId: session.userId,
        action: 'dispute_resolved',
        objectType: 'dispute',
        objectId: disputeId,
      },
    });
  });

  return getManagedDispute(database, session, disputeId);
}
