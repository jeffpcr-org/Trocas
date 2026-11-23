import { strings } from '@/i18n';

export interface StartPreset {
  readonly key: 'now' | 'tomorrow' | 'inTwoDays';
  readonly label: string;
}

export interface DurationPreset {
  readonly key: 'oneDay' | 'threeDays' | 'oneWeek' | 'twoWeeks';
  readonly label: string;
  readonly days: number;
}

export const START_PRESETS: readonly StartPreset[] = [
  { key: 'now', label: strings.blockWindows.starts.now },
  { key: 'tomorrow', label: strings.blockWindows.starts.tomorrow },
  { key: 'inTwoDays', label: strings.blockWindows.starts.inTwoDays },
];

export const DURATION_PRESETS: readonly DurationPreset[] = [
  { key: 'oneDay', label: strings.blockWindows.durations.oneDay, days: 1 },
  { key: 'threeDays', label: strings.blockWindows.durations.threeDays, days: 3 },
  { key: 'oneWeek', label: strings.blockWindows.durations.oneWeek, days: 7 },
  { key: 'twoWeeks', label: strings.blockWindows.durations.twoWeeks, days: 14 },
];

/**
 * The period a manager picks with two rows of chips: when it starts and how long it lasts.
 *
 * As with scheduling an exchange, a native date picker would be a native dependency and a second
 * screen; a pause for building works or an assembly is planned in whole days. "Agora" starts at the
 * current minute, the others at local midnight. Pure, so it can be tested with a fixed `now`.
 */
export function blockPeriod(
  now: Date,
  start: StartPreset['key'],
  duration: DurationPreset['key'],
): { startsAt: string; endsAt: string } {
  const begin = new Date(now);
  if (start === 'now') {
    begin.setSeconds(0, 0);
  } else {
    begin.setDate(begin.getDate() + (start === 'tomorrow' ? 1 : 2));
    begin.setHours(0, 0, 0, 0);
  }

  const days = DURATION_PRESETS.find((preset) => preset.key === duration)?.days ?? 1;
  const end = new Date(begin);
  end.setDate(end.getDate() + days);

  return { startsAt: begin.toISOString(), endsAt: end.toISOString() };
}
