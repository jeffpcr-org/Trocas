import type { ScheduleChange } from '@trocas/contract';
import { describeChange } from './ScheduleHistory';

const base: ScheduleChange = {
  id: '0192f3a1-0000-7000-8000-000000000001',
  previousScheduledFor: null,
  previousPlace: null,
  scheduledFor: '2026-12-01T13:00:00.000Z',
  place: 'Hall',
  byMe: false,
  authorName: 'Seu Joao',
  at: '2026-11-25T13:00:00.000Z',
};

describe('describeChange', () => {
  it('says who set the first date, without a "before"', () => {
    const line = describeChange(base);
    expect(line.title).toBe('Seu Joao marcou');
    expect(line.now).toContain('Hall');
    expect(line.before).toBeNull();
  });

  it('says who changed it and what it was before', () => {
    const line = describeChange({
      ...base,
      byMe: true,
      previousScheduledFor: '2026-11-30T13:00:00.000Z',
      previousPlace: 'Garagem',
    });
    expect(line.title).toBe('Você remarcou');
    expect(line.before).toContain('Garagem');
  });
});
