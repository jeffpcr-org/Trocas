import { z } from 'zod';
import { idSchema, paginationQuerySchema, pageSchema, slugSchema } from './common.js';

/**
 * Reputation (RN16). Derived from reviews, never stored as a number that could drift from them.
 *
 * `forming` covers one or two reviews: an average of 5.0 from a single review says almost nothing,
 * and presenting it as if it did would make the number misleading rather than informative.
 * `average` is null while there are no reviews — not 0, which would read as a bad score.
 */
export const REPUTATION_STATES = ['no_reviews', 'forming', 'established'] as const;
export const reputationStateSchema = z.enum(REPUTATION_STATES);
export type ReputationState = z.infer<typeof reputationStateSchema>;

export const reputationSchema = z.strictObject({
  average: z.number().min(1).max(5).nullable(),
  total: z.number().int().min(0),
  state: reputationStateSchema,
});

export type Reputation = z.infer<typeof reputationSchema>;

export const residentSkillSchema = z.strictObject({
  id: idSchema,
  slug: slugSchema,
  name: z.string(),
  category: z.strictObject({
    id: idSchema,
    slug: slugSchema,
    name: z.string(),
  }),
  /** What the resident added in their own words, if anything. */
  note: z.string().nullable(),
});

/**
 * A neighbour's public profile (RN22).
 *
 * The strictness of this schema is load-bearing. Because it rejects unknown keys, a contract test
 * that validates a real response against it fails the moment a field leaks into the output — which
 * is the failure mode that matters, since the field that leaks will be one added months from now by
 * someone who never read this file.
 *
 * Deliberately absent: `fullName`, `email`, `condominiumId`, `externalUserId`, `role`. `location`
 * is present because a tower or street name is a spatial reference without being an address;
 * `unit` is null unless the resident opted in (RN23).
 */
export const publicResidentSchema = z.strictObject({
  id: idSchema,
  displayName: z.string(),
  location: z.string().nullable(),
  unit: z.string().nullable(),
  skills: z.array(residentSkillSchema),
  reputation: reputationSchema,
  completedExchanges: z.number().int().min(0),
  /** RN03: an inactive resident stays visible as a record, but cannot be transacted with. */
  active: z.boolean(),
});

export type PublicResident = z.infer<typeof publicResidentSchema>;

export const residentsListQuerySchema = paginationQuerySchema.extend({
  /** Filter by one skill of the taxonomy. Optional; the board in Sprint 2 builds on this. */
  skillId: idSchema.optional(),
});

export const residentsListResponseSchema = pageSchema(publicResidentSchema);

export const residentParamsSchema = z.strictObject({
  id: idSchema,
});
