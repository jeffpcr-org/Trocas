import type { RankingPeriod } from '@trocas/contract';

/**
 * The ranking of the most active residents (F1) — the arithmetic only, with no database in sight, so
 * the rules for "how far back" and "who comes first" can be tested in milliseconds.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The instant a period starts at, or `null` for "all time".
 *
 * Counted back from `now` in plain 24-hour days rather than calendar months: "the last 30 days" means
 * the same thing on every date, and a month-based window would make February look quieter than March.
 */
export function periodStart(period: RankingPeriod, now: Date): Date | null {
  switch (period) {
    case '30d':
      return new Date(now.getTime() - 30 * DAY_MS);
    case '90d':
      return new Date(now.getTime() - 90 * DAY_MS);
    case 'year':
      return new Date(now.getTime() - 365 * DAY_MS);
    case 'all':
      return null;
  }
}

export interface CountForUser {
  readonly userId: string;
  readonly count: number;
}

/**
 * Adds up the counts for each person. A resident appears once as a requester and once as a provider
 * (the two groupings come from two queries), and what the ranking wants is the sum: an exchange counts
 * for both of its participants, whichever side they were on.
 */
export function tally(groups: readonly CountForUser[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const { userId, count } of groups) {
    totals.set(userId, (totals.get(userId) ?? 0) + count);
  }
  return totals;
}

export interface Ranked {
  readonly userId: string;
  readonly count: number;
}

/**
 * The top `limit` people by count, highest first. Ties are broken by name and then by id, so two
 * residents with the same number always come out in the same order and the screen does not shuffle
 * between refreshes.
 *
 * Anyone with a count below one is left out: a ranking of the most *active* people has no place for
 * somebody who has done nothing.
 */
export function topRanked(
  counts: ReadonlyMap<string, number>,
  names: ReadonlyMap<string, string>,
  limit: number,
): Ranked[] {
  return [...counts]
    .filter(([, count]) => count >= 1)
    .map(([userId, count]) => ({ userId, count }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        (names.get(a.userId) ?? '').localeCompare(names.get(b.userId) ?? '', 'pt-BR') ||
        a.userId.localeCompare(b.userId),
    )
    .slice(0, limit);
}
