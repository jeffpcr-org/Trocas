import { z } from 'zod';
import { boundedTextSchema, idSchema, paginationQuerySchema, pageSchema } from './common.js';
import { instantSchema } from './listings.js';

/**
 * The manager's notice board (epic F, F2, RN18).
 *
 * A notice is visible to every resident of the condominium that published it, and to nobody else. It
 * belongs to the manager: residents read it, only the manager writes it.
 *
 * There is no draft step and no republishing. A notice is published when it is created, can be edited
 * while it is up, and once unpublished it stays unpublished — correcting a mistake means writing a new
 * one, which leaves an honest trail of what the condominium was told and when.
 */
export const NOTICE_STATUSES = ['published', 'unpublished'] as const;
export const noticeStatusSchema = z.enum(NOTICE_STATUSES);
export type NoticeStatus = z.infer<typeof noticeStatusSchema>;

export const noticeSchema = z.strictObject({
  id: idSchema,
  title: z.string(),
  body: z.string(),
  status: noticeStatusSchema,
  publishedAt: instantSchema.nullable(),
  unpublishedAt: instantSchema.nullable(),
  /** The author's display name. A manager's notice is signed; their e-mail never is. */
  authorName: z.string(),
  createdAt: instantSchema,
});

export type Notice = z.infer<typeof noticeSchema>;

export const noticesListQuerySchema = paginationQuerySchema;
export const noticesListResponseSchema = pageSchema(noticeSchema);

export const noticeParamsSchema = z.strictObject({ id: idSchema });

export const createNoticeBodySchema = z.strictObject({
  title: boundedTextSchema(3, 100),
  body: boundedTextSchema(3, 2000),
});

export type CreateNoticeBody = z.infer<typeof createNoticeBodySchema>;

export const updateNoticeBodySchema = z
  .strictObject({
    title: boundedTextSchema(3, 100).optional(),
    body: boundedTextSchema(3, 2000).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    message: 'send at least one field to change',
  });

export type UpdateNoticeBody = z.infer<typeof updateNoticeBodySchema>;
