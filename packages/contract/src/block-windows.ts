import { z } from 'zod';
import { boundedTextSchema, idSchema, paginationQuerySchema, pageSchema } from './common.js';
import { instantSchema } from './listings.js';

/**
 * Block windows (epic G, F13, RN12, RN19).
 *
 * The manager can suspend new exchanges for a period — building works, an assembly, a change in the
 * rules — with a reason every resident reads. Exchanges already open carry on; only new requests are
 * refused while a window is in force.
 *
 * A window is `scheduled` before it starts, `active` while it is in force, and `ended` after its end
 * or once the manager closes it early. Closing keeps the announced end, so the record says both what
 * the condominium was told and what actually happened.
 */
export const BLOCK_WINDOW_STATUSES = ['scheduled', 'active', 'ended'] as const;
export const blockWindowStatusSchema = z.enum(BLOCK_WINDOW_STATUSES);
export type BlockWindowStatus = z.infer<typeof blockWindowStatusSchema>;

export const blockWindowSchema = z.strictObject({
  id: idSchema,
  reason: z.string(),
  startsAt: instantSchema,
  /** The end that was announced. */
  endsAt: instantSchema,
  /** When the manager ended it early, if they did. */
  closedAt: instantSchema.nullable(),
  status: blockWindowStatusSchema,
  /** The manager's display name. Signed like a notice; never an e-mail. */
  createdByName: z.string(),
  createdAt: instantSchema,
});

export type BlockWindow = z.infer<typeof blockWindowSchema>;

export const blockWindowsListQuerySchema = paginationQuerySchema;
export const blockWindowsListResponseSchema = pageSchema(blockWindowSchema);

export const blockWindowParamsSchema = z.strictObject({ id: idSchema });

/** RN19: start, end and reason are all required, and the end comes after the start. */
export const createBlockWindowBodySchema = z
  .strictObject({
    startsAt: instantSchema,
    endsAt: instantSchema,
    reason: boundedTextSchema(3, 300),
  })
  .refine((body) => Date.parse(body.endsAt) > Date.parse(body.startsAt), {
    message: 'the end must come after the start',
    path: ['endsAt'],
  });

export type CreateBlockWindowBody = z.infer<typeof createBlockWindowBodySchema>;
