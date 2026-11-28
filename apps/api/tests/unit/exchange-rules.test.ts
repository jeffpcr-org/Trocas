import type { ExchangeStatus } from '@trocas/contract';
import { describe, expect, it } from 'vitest';
import {
  allowedActions,
  statusAfterConfirmation,
  statusesInGroup,
  type AllowedInput,
} from '../../src/domain/exchange-rules.js';

const base: AllowedInput = {
  status: 'requested',
  isListingAuthor: false,
  myConfirmed: false,
  alreadyReviewed: false,
  callerActive: true,
};

const allowed = (overrides: Partial<AllowedInput>) => allowedActions({ ...base, ...overrides });

/** The names of the actions that are on, for readable assertions. */
const on = (overrides: Partial<AllowedInput>): string[] =>
  Object.entries(allowed(overrides))
    .filter(([, value]) => value)
    .map(([key]) => key)
    .sort();

describe('the exchange state machine (docs §11.2)', () => {
  it('lets only the listing author accept or decline a request', () => {
    expect(on({ status: 'requested', isListingAuthor: true })).toEqual([
      'accept',
      'decline',
      'message',
    ]);
  });

  it('lets the other side withdraw a request with cancel, not answer it', () => {
    expect(on({ status: 'requested', isListingAuthor: false })).toEqual(['cancel', 'message']);
  });

  it('lets either side schedule and cancel an accepted exchange', () => {
    for (const isListingAuthor of [true, false]) {
      expect(on({ status: 'accepted', isListingAuthor })).toEqual([
        'cancel',
        'message',
        'schedule',
      ]);
    }
  });

  it('lets either side confirm, reschedule or cancel a scheduled exchange', () => {
    expect(on({ status: 'scheduled' })).toEqual(['cancel', 'confirm', 'message', 'schedule']);
  });

  it('stops cancelling once someone has confirmed (RN10)', () => {
    expect(on({ status: 'awaiting_confirmation' })).toEqual(['confirm', 'message']);
  });

  it('offers confirm only to the person who has not confirmed yet (RN11)', () => {
    expect(on({ status: 'awaiting_confirmation', myConfirmed: true })).toEqual(['message']);
  });

  it('offers a review once, after completion (RN13, RN14)', () => {
    expect(on({ status: 'completed' })).toEqual(['message', 'review']);
    expect(on({ status: 'completed', alreadyReviewed: true })).toEqual(['message']);
  });

  it('closes the conversation of a refused or cancelled exchange', () => {
    expect(on({ status: 'declined' })).toEqual([]);
    expect(on({ status: 'cancelled' })).toEqual([]);
  });

  it('lets an inactive resident look but not act (RN03)', () => {
    for (const status of [
      'requested',
      'accepted',
      'scheduled',
      'awaiting_confirmation',
      'completed',
    ] as const satisfies readonly ExchangeStatus[]) {
      expect(on({ status, isListingAuthor: true, callerActive: false })).toEqual([]);
    }
  });

  it('never offers review before the exchange is completed (RN13)', () => {
    for (const status of [
      'requested',
      'accepted',
      'declined',
      'scheduled',
      'awaiting_confirmation',
      'cancelled',
    ] as const satisfies readonly ExchangeStatus[]) {
      expect(allowed({ status }).review).toBe(false);
    }
  });
});

describe('confirmation (RN11)', () => {
  it('waits for the other person after the first confirmation', () => {
    expect(statusAfterConfirmation(false)).toBe('awaiting_confirmation');
  });

  it('completes on the second', () => {
    expect(statusAfterConfirmation(true)).toBe('completed');
  });
});

describe('the "Minhas trocas" groups (C6)', () => {
  it('covers every status exactly once', () => {
    const every = (['requested', 'in_progress', 'completed', 'closed'] as const).flatMap(
      (group) => [...statusesInGroup(group)],
    );

    expect([...every].sort()).toEqual(
      [
        'accepted',
        'awaiting_confirmation',
        'cancelled',
        'completed',
        'declined',
        'requested',
        'scheduled',
      ].sort(),
    );
  });
});
