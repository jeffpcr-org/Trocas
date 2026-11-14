import type { Exchange, ExchangeMessage, ExchangeStatus, ListingKind } from '@trocas/contract';
import { allowedActions } from '../domain/exchange-rules.js';

/**
 * An exchange as one of its two participants sees it.
 *
 * Everything here is written from the caller's point of view — `counterpart` is the other person,
 * `myConfirmed` is the caller's confirmation — so the client never works out which of requester and
 * provider it is. `allowed` is the state machine's answer for this person at this moment.
 */

interface PartyRecord {
  id: string;
  displayName: string;
  unit: { location: { name: string } };
}

export interface ExchangeRecord {
  id: string;
  status: ExchangeStatus;
  scheduledFor: Date | null;
  place: string | null;
  requesterConfirmedAt: Date | null;
  providerConfirmedAt: Date | null;
  cancellationReason: string | null;
  cancelledById: string | null;
  cancelledAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  requesterId: string;
  providerId: string;
  listing: { id: string; title: string; kind: ListingKind; authorId: string };
  requester: PartyRecord;
  provider: PartyRecord;
  /** Only the caller's own review is selected; the other participant's is not part of this view. */
  reviews: readonly { score: number; comment: string | null }[];
}

export function toExchange(
  record: ExchangeRecord,
  viewer: { userId: string; active: boolean },
): Exchange {
  const iAmRequester = record.requesterId === viewer.userId;
  const counterpart = iAmRequester ? record.provider : record.requester;
  const myConfirmedAt = iAmRequester ? record.requesterConfirmedAt : record.providerConfirmedAt;
  const theirConfirmedAt = iAmRequester ? record.providerConfirmedAt : record.requesterConfirmedAt;
  const myReview = record.reviews[0] ?? null;

  return {
    id: record.id,
    status: record.status,
    listing: { id: record.listing.id, title: record.listing.title, kind: record.listing.kind },
    counterpart: {
      id: counterpart.id,
      displayName: counterpart.displayName,
      location: counterpart.unit.location.name,
    },
    myRole: iAmRequester ? 'requester' : 'provider',
    scheduledFor: record.scheduledFor?.toISOString() ?? null,
    place: record.place,
    myConfirmed: myConfirmedAt !== null,
    theirConfirmed: theirConfirmedAt !== null,
    closure:
      record.cancellationReason !== null && record.cancelledAt !== null
        ? {
            reason: record.cancellationReason,
            byMe: record.cancelledById === viewer.userId,
            at: record.cancelledAt.toISOString(),
          }
        : null,
    completedAt: record.completedAt?.toISOString() ?? null,
    myReview: myReview === null ? null : { score: myReview.score, comment: myReview.comment },
    allowed: allowedActions({
      status: record.status,
      isListingAuthor: record.listing.authorId === viewer.userId,
      myConfirmed: myConfirmedAt !== null,
      alreadyReviewed: myReview !== null,
      callerActive: viewer.active,
    }),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export interface MessageRecord {
  id: string;
  body: string;
  createdAt: Date;
  author: { id: string; displayName: string };
}

export function toMessage(record: MessageRecord, viewerId: string): ExchangeMessage {
  return {
    id: record.id,
    body: record.body,
    mine: record.author.id === viewerId,
    authorName: record.author.displayName,
    createdAt: record.createdAt.toISOString(),
  };
}
