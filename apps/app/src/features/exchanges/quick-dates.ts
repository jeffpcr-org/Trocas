import { strings } from '@/i18n';

export interface QuickDate {
  readonly key: string;
  readonly label: string;
  /** The instant, as the API expects it. */
  readonly iso: string;
}

/** `days` from `from`, at `hour`:00 local time. */
function atHour(from: Date, days: number, hour: number): Date {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date;
}

/**
 * A handful of ready-made times for "combinar data e local".
 *
 * A native date picker would be a native dependency and a second screen; for scheduling a favour
 * between neighbours, "amanhã às 18h" covers nearly every case, and the neighbours can settle the
 * exact minute in the chat. Pure so it can be tested with a fixed `now`.
 */
export function quickDates(now: Date): readonly QuickDate[] {
  const label = strings.exchange.quickDates;
  // 0 = Sunday … 6 = Saturday. Always the *next* Saturday, never today.
  const untilSaturday = (6 - now.getDay() + 7) % 7 || 7;

  return [
    { key: 'tomorrowMorning', label: label.tomorrowMorning, iso: atHour(now, 1, 10).toISOString() },
    { key: 'tomorrowEvening', label: label.tomorrowEvening, iso: atHour(now, 1, 18).toISOString() },
    { key: 'inTwoDays', label: label.inTwoDays, iso: atHour(now, 2, 10).toISOString() },
    { key: 'inThreeDays', label: label.inThreeDays, iso: atHour(now, 3, 10).toISOString() },
    {
      key: 'nextSaturday',
      label: label.nextSaturday,
      iso: atHour(now, untilSaturday, 10).toISOString(),
    },
  ];
}
