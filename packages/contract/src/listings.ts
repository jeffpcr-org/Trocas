import { z } from 'zod';
import { boundedTextSchema, idSchema, paginationQuerySchema, pageSchema } from './common.js';
import { reputationSchema } from './residents.js';

/**
 * The board (epic B): offers ("sei fazer") and requests ("preciso de").
 *
 * `offer` and `request` are the two directions of the same thing, so they share one shape. The kind
 * never changes after creation (RN05): editing an offer into a request would silently turn a person
 * who volunteered into a person asking, and every exchange already opened on it would change meaning.
 */
export const LISTING_KINDS = ['offer', 'request'] as const;
export const listingKindSchema = z.enum(LISTING_KINDS);
export type ListingKind = z.infer<typeof listingKindSchema>;

/**
 * `draft` and `paused` exist in the state machine (docs §11.1) but no screen produces them yet, so
 * a listing is created `active` and ends `closed`. They are in the enum so adding them later is not
 * a contract break.
 */
export const LISTING_STATUSES = ['draft', 'active', 'paused', 'closed'] as const;
export const listingStatusSchema = z.enum(LISTING_STATUSES);
export type ListingStatus = z.infer<typeof listingStatusSchema>;

/** An ISO-8601 instant as JSON carries it. Dates cross the wire as text and are parsed by the client. */
export const instantSchema = z.iso.datetime();

/**
 * Who published a listing, as a neighbour sees them: display name, tower or street and reputation.
 * Never the e-mail, the full name or the unit (RN22) — the same allowlist as a public profile.
 */
export const listingAuthorSchema = z.strictObject({
  id: idSchema,
  displayName: z.string(),
  location: z.string().nullable(),
  reputation: reputationSchema,
});

export const listingSchema = z.strictObject({
  id: idSchema,
  kind: listingKindSchema,
  title: z.string(),
  description: z.string(),
  status: listingStatusSchema,
  category: z.strictObject({ id: idSchema, slug: z.string(), name: z.string() }),
  author: listingAuthorSchema,
  /** True when the caller published it. Tells the client which buttons to offer; the server still checks. */
  isMine: z.boolean(),
  /**
   * Whether the caller may open an exchange on this listing right now. Computed by the server from
   * RN06 (closed), RN07 (own listing) and RN03 (inactive), so the client decides nothing.
   */
  canRequest: z.boolean(),
  createdAt: instantSchema,
});

export type Listing = z.infer<typeof listingSchema>;

export const listingsListQuerySchema = paginationQuerySchema.extend({
  /** Text search over title and description (F02). */
  q: boundedTextSchema(1, 80).optional(),
  kind: listingKindSchema.optional(),
  categoryId: idSchema.optional(),
  /**
   * F03: only authors whose average is at least this. Authors with no reviews are left out, because
   * "no reviews yet" is not a score. This narrows what the caller sees; it never gates an action
   * (RN17).
   */
  minRating: z.coerce.number().min(1).max(5).optional(),
  /** `true` returns the caller's own listings, closed ones included. */
  mine: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

export type ListingsListQuery = z.infer<typeof listingsListQuerySchema>;

export const listingsListResponseSchema = pageSchema(listingSchema);

export const listingParamsSchema = z.strictObject({ id: idSchema });

export const createListingBodySchema = z.strictObject({
  kind: listingKindSchema,
  categoryId: idSchema,
  title: boundedTextSchema(3, 80),
  description: boundedTextSchema(10, 1000),
});

export type CreateListingBody = z.infer<typeof createListingBodySchema>;

/** `kind` is deliberately absent: it does not change after creation. */
export const updateListingBodySchema = z
  .strictObject({
    categoryId: idSchema.optional(),
    title: boundedTextSchema(3, 80).optional(),
    description: boundedTextSchema(10, 1000).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    message: 'send at least one field to change',
  });

export type UpdateListingBody = z.infer<typeof updateListingBodySchema>;
