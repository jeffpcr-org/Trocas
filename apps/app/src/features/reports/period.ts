import { monthsBetween, REPORT_MAX_MONTHS, type ReportMonth } from '@trocas/contract';
import { strings } from '@/i18n';

/** Month arithmetic for the report's period filter. Months are `YYYY-MM`, as the API takes them. */

export function currentMonth(now: Date = new Date()): ReportMonth {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function addMonths(month: ReportMonth, count: number): ReportMonth {
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  const index = year * 12 + (monthNumber - 1) + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** The last `count` months, ending with the current one. */
export function lastMonths(count: number, now: Date = new Date()): Period {
  const to = currentMonth(now);
  return { from: addMonths(to, -(count - 1)), to };
}

/** `2026-03` → `mar/2026`. */
export function formatMonth(month: ReportMonth): string {
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  return `${strings.reports.months[monthNumber - 1] ?? ''}/${year}`;
}

export interface Period {
  readonly from: ReportMonth;
  readonly to: ReportMonth;
}

/** Why a period cannot be asked for, in the manager's words — or null when it can. */
export function periodProblem(period: Period): string | null {
  const months = monthsBetween(period.from, period.to);
  if (months < 1) return strings.reports.invalidPeriod;
  if (months > REPORT_MAX_MONTHS) return strings.reports.tooLong;
  return null;
}
