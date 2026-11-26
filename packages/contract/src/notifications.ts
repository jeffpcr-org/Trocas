import { z } from 'zod';
import { idSchema, paginationQuerySchema, pageSchema } from './common.js';
import { instantSchema } from './listings.js';

/**
 * In-app notifications (epic E, F09).
 *
 * A notification is a pointer, never a copy: it says what happened and where, and the app opens the
 * exchange or the notice to show the rest. It never carries the body of a message or the text of a
 * review — those stay where their own access rules apply (RN09).
 *
 * `subject` and `actorName` are looked up when the list is read, not stored, so a renamed listing or
 * neighbour shows as they are now, and a notice taken down no longer shows its title.
 */
export const NOTIFICATION_KINDS = [
  'exchange_requested',
  'exchange_accepted',
  'exchange_declined',
  'exchange_cancelled',
  'exchange_rescheduled',
  'message_received',
  'review_received',
  'notice_published',
] as const;
export const notificationKindSchema = z.enum(NOTIFICATION_KINDS);
export type NotificationKind = z.infer<typeof notificationKindSchema>;

export const notificationSchema = z.strictObject({
  id: idSchema,
  kind: notificationKindSchema,
  /** The exchange it is about, for every kind but `notice_published`. */
  exchangeId: idSchema.nullable(),
  /** The notice it is about, for `notice_published`. */
  noticeId: idSchema.nullable(),
  /** The listing's title, or the notice's title; `null` when it is no longer visible. */
  subject: z.string().nullable(),
  /** The other participant of the exchange, as their display name; `null` for a notice. */
  actorName: z.string().nullable(),
  read: z.boolean(),
  createdAt: instantSchema,
});

export type Notification = z.infer<typeof notificationSchema>;

export const notificationsListQuerySchema = paginationQuerySchema;
export const notificationsListResponseSchema = pageSchema(notificationSchema);

export const notificationParamsSchema = z.strictObject({ id: idSchema });

export const unreadCountResponseSchema = z.strictObject({
  count: z.number().int().nonnegative(),
});

export const markAllReadResponseSchema = z.strictObject({
  updated: z.number().int().nonnegative(),
});
