import type { Reputation } from '@trocas/contract';

/**
 * Reputation (RN16). Computed from the reviews a resident received, never stored as a column that
 * could drift away from the rows it summarises.
 *
 * Three states rather than a bare number, because a number alone misleads at low volume: a single
 * five-star review averages 5.0, and showing "5,0" next to a neighbour with forty reviews invites a
 * comparison that the data does not support. Below three reviews the interface says "reputação em
 * formação" instead.
 *
 * `average` is null with no reviews — not 0, which reads as the worst possible score rather than as
 * the absence of one. RN17: reputation is not currency. It unlocks nothing, it is not transferable,
 * and no rule anywhere may consult it to decide whether an action is allowed.
 */
export function calculateReputation(scores: readonly number[]): Reputation {
  const total = scores.length;

  if (total === 0) {
    return { average: null, total: 0, state: 'no_reviews' };
  }

  const sum = scores.reduce((accumulated, score) => accumulated + score, 0);
  // One decimal place, which is what the interface shows ("4,8 — 12 avaliações").
  const average = Math.round((sum / total) * 10) / 10;

  return {
    average,
    total,
    state: total < 3 ? 'forming' : 'established',
  };
}
