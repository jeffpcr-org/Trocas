import { blockPeriod } from './presets';

describe('blockPeriod', () => {
  // A Monday, mid-afternoon, local time.
  const now = new Date(2026, 10, 23, 15, 42, 17);

  it('starts "now" at the current minute and lasts whole days', () => {
    const period = blockPeriod(now, 'now', 'oneDay');
    expect(new Date(period.startsAt)).toEqual(new Date(2026, 10, 23, 15, 42, 0));
    expect(new Date(period.endsAt)).toEqual(new Date(2026, 10, 24, 15, 42, 0));
  });

  it('starts "tomorrow" at local midnight', () => {
    const period = blockPeriod(now, 'tomorrow', 'oneWeek');
    expect(new Date(period.startsAt)).toEqual(new Date(2026, 10, 24, 0, 0, 0));
    expect(new Date(period.endsAt)).toEqual(new Date(2026, 11, 1, 0, 0, 0));
  });

  it('always ends after it starts', () => {
    for (const start of ['now', 'tomorrow', 'inTwoDays'] as const) {
      for (const duration of ['oneDay', 'threeDays', 'oneWeek', 'twoWeeks'] as const) {
        const period = blockPeriod(now, start, duration);
        expect(Date.parse(period.endsAt)).toBeGreaterThan(Date.parse(period.startsAt));
      }
    }
  });
});
