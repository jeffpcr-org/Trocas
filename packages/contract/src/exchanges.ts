import { z } from 'zod';
import { boundedTextSchema, idSchema, paginationQuerySchema, pageSchema } from './common.js';
import { instantSchema, listingKindSchema } from './listings.js';

/**
 * Exchanges (epics C and D): one concrete service agreed between two neighbours.
 *
 * The state machine is docs §11.2. The API refuses a transition that is not listed there with `409`;
 * the client never needs to know the table, because every exchange carries `allowed`, the list of
 * things the caller can do to it right now.
 */
export const EXCHANGE_STATUSES = [
  'requested',
  'accepted',
  'declined',
  'scheduled',
  'awaiting_confirmation',
  'completed',
  'cancelled',
] as const;
export const exchangeStatusSchema = z.enum(EXCHANGE_STATUSES);
export type ExchangeStatus = z.infer<typeof exchangeStatusSchema>;

/**
 * C6, "Minhas trocas". Four buckets rather than seven statuses, because that is how a person thinks
 * about them: waiting for an answer, happening, done, and over without happening.
 */
export const EXCHANGE_GROUPS = ['requested', 'in_progress', 'completed', 'closed'] as const;
export const exchangeGroupSchema = z.enum(EXCHANGE_GROUPS);
export type ExchangeGroup = z.infer<typeof exchangeGroupSchema>;

export const exchangePartySchema = z.strictObject({
  id: idSchema,
  displayName: z.string(),
  location: z.string().nullable(),
});

export const exchangeAllowedSchema = z.strictObject({
  accept: z.boolean(),
  decline: z.boolean(),
  schedule: z.boolean(),
  cancel: z.boolean(),
  confirm: z.boolean(),
  review: z.boolean(),
  message: z.boolean(),
});

export type ExchangeAllowed = z.infer<typeof exchangeAllowedSchema>;

export const exchangeSchema = z.strictObject({
  id: idSchema,
  status: exchangeStatusSchema,
  listing: z.strictObject({
    id: idSchema,
    title: z.string(),
    kind: listingKindSchema,
  }),
  /** The other person. The caller is already known; showing them to themselves adds nothing. */
  counterpart: exchangePartySchema,
  /** `requester` asked for the service, `provider` is doing it (RN08). */
  myRole: z.enum(['requester', 'provider']),
  scheduledFor: instantSchema.nullable(),
  place: z.string().nullable(),
  myConfirmed: z.boolean(),
  theirConfirmed: z.boolean(),
  /**
   * Why the exchange ended without happening: a refusal or a cancellation (RN10). Visible to both
   * sides, which is the point of requiring a reason.
   */
  closure: z
    .strictObject({
      reason: z.string(),
      byMe: z.boolean(),
      at: instantSchema,
    })
    .nullable(),
  completedAt: instantSchema.nullable(),
  /** The caller's own review of the other person, once given (RN14). */
  myReview: z
    .strictObject({
      score: z.number().int().min(1).max(5),
      comment: z.string().nullable(),
    })
    .nullable(),
  allowed: exchangeAllowedSchema,
  createdAt: instantSchema,
  updatedAt: instantSchema,
});

export type Exchange = z.infer<typeof exchangeSchema>;

export const exchangesListQuerySchema = paginationQuerySchema.extend({
  group: exchangeGroupSchema.optional(),
});

export const exchangesListResponseSchema = pageSchema(exchangeSchema);

export const exchangeParamsSchema = z.strictObject({ id: idSchema });

/** F04. The provider and the condominium come from the listing and the session, never from the body. */
export const createExchangeBodySchema = z.strictObject({
  listingId: idSchema,
});

export type CreateExchangeBody = z.infer<typeof createExchangeBodySchema>;

/** C2. A refusal carries a reason (docs §8, C2), and the requester can read it. */
export const declineExchangeBodySchema = z.strictObject({
  reason: boundedTextSchema(3, 300),
});

/** C5 / RN10. Cancelling needs a reason, and the reason is visible to both sides. */
export const cancelExchangeBodySchema = z.strictObject({
  reason: boundedTextSchema(3, 300),
});

/** C4. When and where. The date must be in the future; the server checks it against its own clock. */
export const scheduleExchangeBodySchema = z.strictObject({
  scheduledFor: instantSchema,
  place: boundedTextSchema(2, 120),
});

export type ScheduleExchangeBody = z.infer<typeof scheduleExchangeBodySchema>;

/**
 * C7. One line of the exchange's scheduling history: the first agreed date and place (`previous*`
 * null), or a change to them — who made it and when. Both participants see every line.
 */
export const scheduleChangeSchema = z.strictObject({
  id: idSchema,
  previousScheduledFor: instantSchema.nullable(),
  previousPlace: z.string().nullable(),
  scheduledFor: instantSchema,
  place: z.string(),
  byMe: z.boolean(),
  authorName: z.string(),
  at: instantSchema,
});

export type ScheduleChange = z.infer<typeof scheduleChangeSchema>;

export const scheduleHistoryResponseSchema = z.strictObject({
  items: z.array(scheduleChangeSchema),
});

/** D2. RN13–RN15 are enforced by the server; the schema only bounds the input. */
export const reviewExchangeBodySchema = z.strictObject({
  score: z.number().int().min(1).max(5),
  comment: boundedTextSchema(1, 500).nullable().optional(),
});

export type ReviewExchangeBody = z.infer<typeof reviewExchangeBodySchema>;

// ---------------------------------------------------------------------------
// Chat (C3)
// ---------------------------------------------------------------------------

/**
 * One message. Plain text: no HTML, no attachment, no link rendering. That removes stored XSS and file
 * upload as attack surface instead of defending against them, and it keeps the chat from becoming a
 * way around RN24 (contact only through the internal chat).
 */
export const exchangeMessageSchema = z.strictObject({
  id: idSchema,
  body: z.string(),
  mine: z.boolean(),
  authorName: z.string(),
  createdAt: instantSchema,
});

export type ExchangeMessage = z.infer<typeof exchangeMessageSchema>;

/** The whole conversation, oldest first. A chat between two neighbours about one service is short. */
export const exchangeMessagesResponseSchema = z.strictObject({
  items: z.array(exchangeMessageSchema),
});

export const sendMessageBodySchema = z.strictObject({
  body: boundedTextSchema(1, 1000),
});

export type SendMessageBody = z.infer<typeof sendMessageBodySchema>;
