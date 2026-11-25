import { addMonths, formatMonth, lastMonths, periodProblem } from './period';

describe('the report period', () => {
  it('moves across a year boundary', () => {
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2025-12', 1)).toBe('2026-01');
  });

  it('counts back from the current month', () => {
    expect(lastMonths(6, new Date(2026, 1, 15))).toEqual({ from: '2025-09', to: '2026-02' });
  });

  it('reads as a short month and the year', () => {
    expect(formatMonth('2026-03')).toBe('mar/2026');
  });

  it('refuses a period that is backwards or longer than a year', () => {
    expect(periodProblem({ from: '2026-01', to: '2026-12' })).toBeNull();
    expect(periodProblem({ from: '2026-03', to: '2026-01' })).not.toBeNull();
    expect(periodProblem({ from: '2025-01', to: '2026-01' })).not.toBeNull();
  });
});
