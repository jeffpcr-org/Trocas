import { describe, expect, it } from 'vitest';
import { calculateReputation } from '../../src/domain/reputation.js';

describe('reputation (RN16)', () => {
  it('reports the absence of reviews rather than a zero score', () => {
    // 0 would read as the worst possible rating instead of as "nobody has said anything yet".
    expect(calculateReputation([])).toEqual({ average: null, total: 0, state: 'no_reviews' });
  });

  it('calls one or two reviews a reputation still forming', () => {
    expect(calculateReputation([5])).toEqual({ average: 5, total: 1, state: 'forming' });
    expect(calculateReputation([5, 4])).toEqual({ average: 4.5, total: 2, state: 'forming' });
  });

  it('is established from the third review', () => {
    expect(calculateReputation([5, 4, 3])).toEqual({ average: 4, total: 3, state: 'established' });
  });

  it('rounds to one decimal, which is what the interface shows', () => {
    expect(calculateReputation([5, 4, 4]).average).toBe(4.3);
    expect(calculateReputation([5, 5, 4]).average).toBe(4.7);
  });

  it('handles the lowest and highest possible averages', () => {
    expect(calculateReputation([1, 1, 1]).average).toBe(1);
    expect(calculateReputation([5, 5, 5]).average).toBe(5);
  });
});
