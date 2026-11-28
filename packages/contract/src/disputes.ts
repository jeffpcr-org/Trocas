import { z } from 'zod';
import { boundedTextSchema, idSchema, paginationQuerySchema, pageSchema } from './common.js';
import { instantSchema } from './listings.js';
import { logExchangeSchema } from './manager.js';

/**
 * Disputes (epic G, F14, RN20).
 *
 * When an exchange goes wrong, either participant can open a dispute with a reason. The manager reads
 * the case, may read the exchange's chat — only from inside the dispute, and every reading is audited
 * — and records a decision with a justification that both participants see.
 *
 * `open` until the manager first reads the chat, `in_mediation` after that, `resolved` once a decision
 * is recorded. `closed_without_mediation` exists in the schema for a dispute withdrawn before any
 * mediation; no route produces it yet.
 */
export const DISPUTE_STATUSES = [
  'open',
  'in_mediation',
  'resolved',
  'closed_without_mediation',
] as const;
export const disputeStatusSchema = z.enum(DISPUTE_STATUSES);
export type DisputeStatus = z.infer<typeof disputeStatusSchema>;

/** The statuses in which a dispute is still waiting for the manager. */
export const PENDING_DISPUTE_STATUSES = ['open', 'in_mediation'] as const;

/** Exchange statuses in which a dispute can be opened: something was agreed, so something can go wrong. */
export const DISPUTABLE_EXCHANGE_STATUSES = [
  'accepted',
  'scheduled',
  'awaiting_confirmation',
  'completed',
  'cancelled',
] as const;

// ---------------------------------------------------------------------------
// What the participants see
// ---------------------------------------------------------------------------

export const disputeSchema = z.strictObject({
  id: idSchema,
  exchangeId: idSchema,
  status: disputeStatusSchema,
  reason: z.string(),
  /** Whether the caller is the one who opened it. The other participant sees it too. */
  openedByMe: z.boolean(),
  /** The manager's decision and justification, once recorded (RN20). */
  resolution: z.string().nullable(),
  resolvedAt: instantSchema.nullable(),
  createdAt: instantSchema,
});

export type Dispute = z.infer<typeof disputeSchema>;

export const exchangeDisputesResponseSchema = z.strictObject({
  items: z.array(disputeSchema),
});

/** G2. A participant explains what went wrong. */
export const openDisputeBodySchema = z.strictObject({
  reason: boundedTextSchema(10, 1000),
});

export type OpenDisputeBody = z.infer<typeof openDisputeBodySchema>;

// ---------------------------------------------------------------------------
// What the manager sees
// ---------------------------------------------------------------------------

const disputePartySchema = z.strictObject({
  id: idSchema,
  displayName: z.string(),
  location: z.string().nullable(),
});

/**
 * A dispute as the manager handles it: the case, who opened it, and the exchange it is about — states
 * and dates, as in the exchange log. The chat is a separate, audited request.
 */
export const managedDisputeSchema = z.strictObject({
  id: idSchema,
  status: disputeStatusSchema,
  reason: z.string(),
  openedBy: disputePartySchema,
  exchange: logExchangeSchema,
  resolution: z.string().nullable(),
  resolvedByName: z.string().nullable(),
  resolvedAt: instantSchema.nullable(),
  createdAt: instantSchema,
  updatedAt: instantSchema,
});

export type ManagedDispute = z.infer<typeof managedDisputeSchema>;

export const DISPUTE_FILTERS = ['pending', 'resolved'] as const;
export const disputeFilterSchema = z.enum(DISPUTE_FILTERS);
export type DisputeFilter = z.infer<typeof disputeFilterSchema>;

export const managedDisputesQuerySchema = paginationQuerySchema.extend({
  status: disputeFilterSchema.optional(),
});

export const managedDisputesResponseSchema = pageSchema(managedDisputeSchema);

export const disputeParamsSchema = z.strictObject({ id: idSchema });

/** G3. The decision and why, in words both participants will read. */
export const resolveDisputeBodySchema = z.strictObject({
  resolution: boundedTextSchema(10, 1000),
});

export type ResolveDisputeBody = z.infer<typeof resolveDisputeBodySchema>;
