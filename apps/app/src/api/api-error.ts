import type { ErrorCode } from '@trocas/contract';

/**
 * Failures that happen on the client side of the wire, before or instead of an API answer.
 *
 * - `network_error` — the request never got an answer (API down, wrong URL, no connectivity).
 * - `timeout` — it took longer than we are willing to wait.
 * - `invalid_response` — an answer came back but does not match the contract. Treated as a failure,
 *   never rendered: a response we cannot validate is a response we cannot trust.
 */
export const CLIENT_ERROR_CODES = ['network_error', 'timeout', 'invalid_response'] as const;
export type ClientErrorCode = (typeof CLIENT_ERROR_CODES)[number];

export type AnyErrorCode = ErrorCode | ClientErrorCode;

/**
 * The one error type the data layer throws. Screens switch on `code` to decide what the person reads
 * (see `src/i18n/error-messages.ts`); they never show `message`, which is for developers.
 */
export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    readonly code: AnyErrorCode,
    /** HTTP status, or null when no response arrived. */
    readonly status: number | null,
    message: string,
    /** The API's correlation id, when it sent one. Quote it in a bug report. */
    readonly requestId: string | null = null,
  ) {
    super(message);
  }

  /** Errors that retrying cannot fix: the request itself is wrong or not allowed. */
  get isPermanent(): boolean {
    return this.status !== null && this.status >= 400 && this.status < 500 && this.status !== 429;
  }
}
