import { z } from 'zod';
import { idSchema, paginationQuerySchema } from './common.js';

/**
 * The engagement report (epic H, F15, RN21).
 *
 * For each unit of the condominium and each month of a period: how many listings its residents
 * published, how many exchanges they completed and how many reviews they gave. Counts only — never a
 * chat message, never the text of a review.
 *
 * Every unit appears, including the ones with nothing to show: a unit that does not take part is
 * exactly what the manager wants to see. Months are calendar months in Brasília time.
 */

/** `YYYY-MM`. */
export const reportMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use the YYYY-MM format.');
export type ReportMonth = z.infer<typeof reportMonthSchema>;

/** The longest period one report covers. */
export const REPORT_MAX_MONTHS = 12;

/** How many months of `from..to`, both included. */
export function monthsBetween(from: ReportMonth, to: ReportMonth): number {
  const [fromYear, fromMonth] = from.split('-').map(Number) as [number, number];
  const [toYear, toMonth] = to.split('-').map(Number) as [number, number];
  return (toYear - fromYear) * 12 + (toMonth - fromMonth) + 1;
}

export const engagementReportQuerySchema = paginationQuerySchema
  .extend({
    from: reportMonthSchema.optional(),
    to: reportMonthSchema.optional(),
  })
  .superRefine((query, context) => {
    if (query.from === undefined || query.to === undefined) return;
    const months = monthsBetween(query.from, query.to);
    if (months < 1) {
      context.addIssue({
        code: 'custom',
        path: ['to'],
        message: 'The period ends before it starts.',
      });
    } else if (months > REPORT_MAX_MONTHS) {
      context.addIssue({
        code: 'custom',
        path: ['to'],
        message: `A report covers at most ${REPORT_MAX_MONTHS} months.`,
      });
    }
  });
export type EngagementReportQuery = z.infer<typeof engagementReportQuerySchema>;

export const engagementCountsSchema = z.strictObject({
  listingsPublished: z.number().int().nonnegative(),
  exchangesCompleted: z.number().int().nonnegative(),
  reviewsGiven: z.number().int().nonnegative(),
});
export type EngagementCounts = z.infer<typeof engagementCountsSchema>;

export const engagementMonthSchema = engagementCountsSchema.extend({ month: reportMonthSchema });
export type EngagementMonth = z.infer<typeof engagementMonthSchema>;

export const engagementUnitSchema = z.strictObject({
  /** The unit's id. */
  id: idSchema,
  /** The unit's code, as the condominium knows it ("B-301"). The manager may see it (§10.2). */
  unit: z.string(),
  /** The block or street. */
  location: z.string(),
  /** One entry per month of the period, in order, zeros included. */
  months: z.array(engagementMonthSchema),
  totals: engagementCountsSchema,
});
export type EngagementUnit = z.infer<typeof engagementUnitSchema>;

export const engagementReportResponseSchema = z.strictObject({
  from: reportMonthSchema,
  to: reportMonthSchema,
  items: z.array(engagementUnitSchema),
  nextCursor: idSchema.nullable(),
});
export type EngagementReport = z.infer<typeof engagementReportResponseSchema>;
