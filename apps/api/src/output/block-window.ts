import type { BlockWindow, BlockWindowStatus } from '@trocas/contract';

/** A block window as the condominium reads it. An allowlist, like every other output function (RFC §12). */
export interface BlockWindowRecord {
  id: string;
  reason: string;
  startsAt: Date;
  endsAt: Date;
  closedAt: Date | null;
  createdAt: Date;
  createdBy: { displayName: string };
}

/**
 * The status is derived, never stored: a stored "active" would be wrong the minute after the window
 * ended. Closed wins over everything, then the clock decides.
 */
export function blockWindowStatus(record: BlockWindowRecord, now: Date): BlockWindowStatus {
  if (record.closedAt !== null || record.endsAt.getTime() <= now.getTime()) return 'ended';
  if (record.startsAt.getTime() <= now.getTime()) return 'active';
  return 'scheduled';
}

export function toBlockWindow(record: BlockWindowRecord, now: Date): BlockWindow {
  return {
    id: record.id,
    reason: record.reason,
    startsAt: record.startsAt.toISOString(),
    endsAt: record.endsAt.toISOString(),
    closedAt: record.closedAt?.toISOString() ?? null,
    status: blockWindowStatus(record, now),
    createdByName: record.createdBy.displayName,
    createdAt: record.createdAt.toISOString(),
  };
}
