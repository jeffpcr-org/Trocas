import type { ExchangeAllowed, ExchangeStatus } from '@trocas/contract';

/**
 * The exchange state machine (docs §11.2) as pure functions.
 *
 * Nothing here touches the database, which is what lets the unit suite exercise every transition in
 * milliseconds. The domain functions ask these questions and then apply the answer; the client never
 * reproduces them — it receives `allowed` and draws buttons accordingly (NF01, README rule 1).
 *
 * ```
 * requested ──accept──> accepted ──schedule──> scheduled ──confirm──> awaiting_confirmation ──confirm──> completed
 *     │ └──decline──> declined                   │ (1st party)                                (2nd party)
 *     └──────────── cancel ───────────────────────┘
 * ```
 */

/** Statuses from which nothing further can happen to the exchange itself. */
export const TERMINAL_STATUSES: readonly ExchangeStatus[] = ['declined', 'cancelled', 'completed'];

/** An exchange that is still alive: a person cannot open a second one on the same listing. */
export const OPEN_STATUSES: readonly ExchangeStatus[] = [
  'requested',
  'accepted',
  'scheduled',
  'awaiting_confirmation',
];

export const IN_PROGRESS_STATUSES: readonly ExchangeStatus[] = [
  'accepted',
  'scheduled',
  'awaiting_confirmation',
];

/** Statuses from which the exchange can still be cancelled (RN10: "até a confirmação de realização"). */
const CANCELLABLE: readonly ExchangeStatus[] = ['requested', 'accepted', 'scheduled'];

/** Statuses in which the chat is open. A refused or cancelled exchange is a closed conversation. */
const CHAT_OPEN: readonly ExchangeStatus[] = [
  'requested',
  'accepted',
  'scheduled',
  'awaiting_confirmation',
  'completed',
];

export interface AllowedInput {
  readonly status: ExchangeStatus;
  /** The caller published the listing the exchange is about. The author answers the request. */
  readonly isListingAuthor: boolean;
  readonly myConfirmed: boolean;
  readonly alreadyReviewed: boolean;
  /** RN03: an inactive resident can look, but cannot act. */
  readonly callerActive: boolean;
}

const NOTHING: ExchangeAllowed = {
  accept: false,
  decline: false,
  schedule: false,
  cancel: false,
  confirm: false,
  review: false,
  message: false,
};

/**
 * What the caller may do to this exchange right now.
 *
 * Who answers a request: always the listing's author. On an offer that is the provider; on a request
 * ("preciso de") it is the requester, who is the one being offered help. Deriving it from the listing
 * rather than from the role keeps one rule for both directions.
 */
export function allowedActions(input: AllowedInput): ExchangeAllowed {
  if (!input.callerActive) return NOTHING;

  const { status } = input;

  return {
    accept: status === 'requested' && input.isListingAuthor,
    decline: status === 'requested' && input.isListingAuthor,
    schedule: status === 'accepted' || status === 'scheduled',
    // The author of the listing answers with accept/decline; the other side withdraws with cancel.
    cancel: CANCELLABLE.includes(status) && !(status === 'requested' && input.isListingAuthor),
    confirm: (status === 'scheduled' || status === 'awaiting_confirmation') && !input.myConfirmed,
    review: status === 'completed' && !input.alreadyReviewed,
    message: CHAT_OPEN.includes(status),
  };
}

/**
 * The result of one participant confirming (RN11). The second confirmation is what completes the
 * exchange; the first leaves it waiting for the other person.
 */
export function statusAfterConfirmation(otherPartyAlreadyConfirmed: boolean): ExchangeStatus {
  return otherPartyAlreadyConfirmed ? 'completed' : 'awaiting_confirmation';
}

/** C6 groups, as the statuses each one contains. */
export function statusesInGroup(group: 'requested' | 'in_progress' | 'completed' | 'closed') {
  switch (group) {
    case 'requested':
      return ['requested'] as const;
    case 'in_progress':
      return IN_PROGRESS_STATUSES;
    case 'completed':
      return ['completed'] as const;
    case 'closed':
      return ['declined', 'cancelled'] as const;
  }
}

/** RN14: a review is editable for 24 hours. Kept as a constant so the number lives in one place. */
export const REVIEW_EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;
