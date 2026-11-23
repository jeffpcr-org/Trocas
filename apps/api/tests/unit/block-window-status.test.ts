import { describe, expect, it } from 'vitest';
import { blockWindowStatus, type BlockWindowRecord } from '../../src/output/block-window.js';

const now = new Date('2026-11-23T12:00:00.000Z');
const hour = 60 * 60 * 1000;

function record(
  startOffset: number,
  endOffset: number,
  closedAt: Date | null = null,
): BlockWindowRecord {
  return {
    id: '0192f3a1-0000-7000-8000-000000000001',
    reason: 'Obra no hall',
    startsAt: new Date(now.getTime() + startOffset),
    endsAt: new Date(now.getTime() + endOffset),
    closedAt,
    createdAt: new Date(now.getTime() - 24 * hour),
    createdBy: { displayName: 'Ana' },
  };
}

describe('block window status (F13)', () => {
  it('is scheduled before it starts', () => {
    expect(blockWindowStatus(record(hour, 2 * hour), now)).toBe('scheduled');
  });

  it('is active from its start until its end', () => {
    expect(blockWindowStatus(record(0, hour), now)).toBe('active');
    expect(blockWindowStatus(record(-hour, hour), now)).toBe('active');
  });

  it('is ended at its end, not a moment later', () => {
    expect(blockWindowStatus(record(-2 * hour, 0), now)).toBe('ended');
  });

  it('is ended once the manager closes it, whatever the planned end says', () => {
    expect(blockWindowStatus(record(-hour, hour, now), now)).toBe('ended');
    expect(blockWindowStatus(record(hour, 2 * hour, now), now)).toBe('ended');
  });
});
