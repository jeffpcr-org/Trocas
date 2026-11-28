import type { Listing, ListingKind, ListingStatus } from '@trocas/contract';
import { calculateReputation } from '../domain/reputation.js';

/**
 * A listing as the board shows it. An allowlist, like every other output function (RFC §12): the
 * author appears as display name, location and reputation — never the e-mail, the full name or the
 * unit — because the board is public to the whole condominium (RN22).
 */
export interface ListingRecord {
  id: string;
  kind: ListingKind;
  title: string;
  description: string;
  status: ListingStatus;
  createdAt: Date;
  category: { id: string; slug: string; name: string };
  author: {
    id: string;
    displayName: string;
    active: boolean;
    unit: { location: { name: string } };
    reviewsReceived: readonly { score: number }[];
  };
}

export interface ListingViewer {
  readonly userId: string;
  /** RN03. An inactive resident reads the board but cannot ask for anything. */
  readonly active: boolean;
}

export function toListing(
  record: ListingRecord,
  viewer: ListingViewer,
  hasOpenExchange: boolean,
): Listing {
  const isMine = record.author.id === viewer.userId;

  return {
    id: record.id,
    kind: record.kind,
    title: record.title,
    description: record.description,
    status: record.status,
    category: { id: record.category.id, slug: record.category.slug, name: record.category.name },
    author: {
      id: record.author.id,
      displayName: record.author.displayName,
      location: record.author.unit.location.name,
      reputation: calculateReputation(record.author.reviewsReceived.map((r) => r.score)),
    },
    isMine,
    // RN06 (closed), RN07 (own listing), RN03 (inactive), and one open exchange per person per
    // listing. The server computes it so the client has nothing to decide.
    canRequest:
      record.status === 'active' &&
      !isMine &&
      viewer.active &&
      record.author.active &&
      !hasOpenExchange,
    createdAt: record.createdAt.toISOString(),
  };
}
