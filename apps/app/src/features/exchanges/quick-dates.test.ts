import { quickDates } from './quick-dates';

/** Local-time constructor, so the assertions hold in any time zone the tests run in. */
const local = (year: number, month: number, day: number, hour = 12) =>
  new Date(year, month - 1, day, hour, 0, 0, 0);

describe('quickDates', () => {
  it('offers tomorrow morning and evening at 10h and 18h local time', () => {
    const dates = quickDates(local(2026, 10, 14)); // a Wednesday
    const byKey = Object.fromEntries(dates.map((date) => [date.key, new Date(date.iso)]));

    expect(byKey['tomorrowMorning']?.getDate()).toBe(15);
    expect(byKey['tomorrowMorning']?.getHours()).toBe(10);
    expect(byKey['tomorrowEvening']?.getDate()).toBe(15);
    expect(byKey['tomorrowEvening']?.getHours()).toBe(18);
  });

  it('puts the saturday option on the coming Saturday', () => {
    const wednesday = quickDates(local(2026, 10, 14)).find((d) => d.key === 'nextSaturday');
    expect(new Date(wednesday?.iso ?? '').getDay()).toBe(6);
    expect(new Date(wednesday?.iso ?? '').getDate()).toBe(17);
  });

  it('never picks today as "next Saturday", even on a Saturday', () => {
    const saturday = local(2026, 10, 17);
    expect(saturday.getDay()).toBe(6);

    const next = quickDates(saturday).find((d) => d.key === 'nextSaturday');
    expect(new Date(next?.iso ?? '').getDate()).toBe(24);
  });

  it('returns only instants in the future, as ISO strings the API accepts', () => {
    const now = local(2026, 10, 14, 23);
    for (const date of quickDates(now)) {
      expect(new Date(date.iso).getTime()).toBeGreaterThan(now.getTime());
      expect(date.iso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    }
  });
});
