import { describe, expect, it } from 'vitest';
import { periodStart, tally, topRanked } from '../../src/domain/ranking.js';

const NOW = new Date('2026-10-17T12:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

describe('periodStart (F1)', () => {
  it('counts back in plain days from now', () => {
    expect(periodStart('30d', NOW)?.getTime()).toBe(NOW.getTime() - 30 * DAY);
    expect(periodStart('90d', NOW)?.getTime()).toBe(NOW.getTime() - 90 * DAY);
    expect(periodStart('year', NOW)?.getTime()).toBe(NOW.getTime() - 365 * DAY);
  });

  it('has no start at all for "all time"', () => {
    expect(periodStart('all', NOW)).toBeNull();
  });

  it('does not depend on how long the calendar month happens to be', () => {
    // "Last 30 days" from 1 March and from 1 April cover the same number of days, which a
    // calendar-month window would not.
    const march = new Date('2026-03-01T00:00:00.000Z');
    const april = new Date('2026-04-01T00:00:00.000Z');

    expect(march.getTime() - (periodStart('30d', march)?.getTime() ?? 0)).toBe(30 * DAY);
    expect(april.getTime() - (periodStart('30d', april)?.getTime() ?? 0)).toBe(30 * DAY);
  });
});

describe('tally', () => {
  it('adds the requester and provider counts of the same person', () => {
    const totals = tally([
      { userId: 'clara', count: 2 },
      { userId: 'joao', count: 1 },
      { userId: 'clara', count: 3 },
    ]);

    expect(totals.get('clara')).toBe(5);
    expect(totals.get('joao')).toBe(1);
  });

  it('is empty for nothing', () => {
    expect(tally([]).size).toBe(0);
  });
});

describe('topRanked', () => {
  const names = new Map([
    ['a', 'Ana'],
    ['b', 'Bruno'],
    ['c', 'Clara'],
    ['d', 'Álvaro'],
  ]);

  it('puts the most active first', () => {
    const ranked = topRanked(
      new Map([
        ['a', 1],
        ['b', 4],
        ['c', 2],
      ]),
      names,
      10,
    );

    expect(ranked.map((entry) => entry.userId)).toEqual(['b', 'c', 'a']);
  });

  it('breaks ties by name, so the order never shuffles between refreshes', () => {
    const ranked = topRanked(
      new Map([
        ['c', 2],
        ['b', 2],
        ['a', 2],
      ]),
      names,
      10,
    );

    expect(ranked.map((entry) => entry.userId)).toEqual(['a', 'b', 'c']);
  });

  it('sorts accented names where a person would look for them', () => {
    // pt-BR collation puts "Álvaro" with the As, not after the Zs as a byte comparison would.
    const ranked = topRanked(
      new Map([
        ['b', 1],
        ['d', 1],
      ]),
      names,
      10,
    );

    expect(ranked.map((entry) => entry.userId)).toEqual(['d', 'b']);
  });

  it('cuts the list at the limit', () => {
    const ranked = topRanked(
      new Map([
        ['a', 5],
        ['b', 4],
        ['c', 3],
      ]),
      names,
      2,
    );

    expect(ranked.map((entry) => entry.userId)).toEqual(['a', 'b']);
  });

  it('leaves out anyone who has done nothing', () => {
    const ranked = topRanked(
      new Map([
        ['a', 0],
        ['b', 1],
      ]),
      names,
      10,
    );

    expect(ranked.map((entry) => entry.userId)).toEqual(['b']);
  });

  it('does not change the map it was given', () => {
    const counts = new Map([
      ['a', 1],
      ['b', 2],
    ]);
    topRanked(counts, names, 10);
    expect([...counts.keys()]).toEqual(['a', 'b']);
  });
});
