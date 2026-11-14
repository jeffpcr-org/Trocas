import { z } from 'zod';
import { exchangeGroupSchema, exchangeStatusSchema } from './exchanges.js';
import { idSchema, paginationQuerySchema, pageSchema } from './common.js';
import { instantSchema, listingKindSchema } from './listings.js';
import { reputationSchema } from './residents.js';

/**
 * The manager's panel (epic F): who is active, and what is happening — as numbers and states, never as
 * the content of anyone's conversation (RN09, RN21).
 *
 * Every route behind these schemas answers `403` to a resident and is scoped to the manager's own
 * condominium. A manager is not a global administrator (RN02).
 */

// ---------------------------------------------------------------------------
// Ranking (F1)
// ---------------------------------------------------------------------------

/** How far back "most active" looks. Counted by when the exchange was *completed*. */
export const RANKING_PERIODS = ['30d', '90d', 'year', 'all'] as const;
export const rankingPeriodSchema = z.enum(RANKING_PERIODS);
export type RankingPeriod = z.infer<typeof rankingPeriodSchema>;

export const rankingQuerySchema = z.strictObject({
  period: rankingPeriodSchema.default('30d'),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type RankingQuery = z.infer<typeof rankingQuerySchema>;

/**
 * One resident in the ranking. `id` is the resident's id, which is also what the profile screen takes.
 * Ordered by completed exchanges in the period, then by name, so ties are stable.
 */
export const rankingEntrySchema = z.strictObject({
  id: idSchema,
  displayName: z.string(),
  location: z.string().nullable(),
  /** Exchanges completed in the period, as requester or as provider. */
  completedExchanges: z.number().int().min(1),
  reputation: reputationSchema,
});

export type RankingEntry = z.infer<typeof rankingEntrySchema>;

export const rankingResponseSchema = z.strictObject({
  period: rankingPeriodSchema,
  items: z.array(rankingEntrySchema),
});

// ---------------------------------------------------------------------------
// Exchange log (F3)
// ---------------------------------------------------------------------------

const logPartySchema = z.strictObject({
  id: idSchema,
  displayName: z.string(),
  location: z.string().nullable(),
});

/**
 * One exchange in the condominium's log: who, about what, where it stands and when. Deliberately
 * absent: the messages, the reasons given for refusing or cancelling, and the reviews. Those belong to
 * the two people involved, and the manager reaches them only through an open dispute (RN09).
 */
export const logExchangeSchema = z.strictObject({
  id: idSchema,
  status: exchangeStatusSchema,
  listing: z.strictObject({ id: idSchema, title: z.string(), kind: listingKindSchema }),
  requester: logPartySchema,
  provider: logPartySchema,
  scheduledFor: instantSchema.nullable(),
  completedAt: instantSchema.nullable(),
  createdAt: instantSchema,
  updatedAt: instantSchema,
});

export type LogExchange = z.infer<typeof logExchangeSchema>;

export const logExchangesQuerySchema = paginationQuerySchema.extend({
  group: exchangeGroupSchema.optional(),
});

export const logExchangesResponseSchema = pageSchema(logExchangeSchema);
