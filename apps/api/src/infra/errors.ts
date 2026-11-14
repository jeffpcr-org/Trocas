import type { ErrorCode, ErrorResponse } from '@trocas/contract';

/** Field-level validation detail. Carries the path and the reason, never the offending value. */
export interface ErrorDetail {
  readonly path: string;
  readonly message: string;
}

/**
 * The status for each error code, in one table.
 *
 * `not_found` for an object in another condominium is the entry that matters: answering `403` would
 * tell the caller that the identifier exists somewhere in the system, which is exactly the fact a
 * tenant boundary is supposed to hide.
 */
const STATUS_BY_CODE: Record<ErrorCode, number> = {
  validation_failed: 400,
  session_missing: 401,
  session_invalid: 401,
  session_ambiguous: 401,
  forbidden_role: 403,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rule_violation: 422,
  rate_limited: 429,
  internal_error: 500,
};

/**
 * An error the client is allowed to see.
 *
 * Anything thrown that is *not* an AppError is treated as a bug and answered with `internal_error`,
 * with the real cause going to the log under the request id. That asymmetry is the point: a message
 * reaches the client only when someone decided it should.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly statusCode: number;
  readonly details: readonly ErrorDetail[] | undefined;

  constructor(code: ErrorCode, message: string, details?: readonly ErrorDetail[]) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = STATUS_BY_CODE[code];
    this.details = details;
  }

  toResponse(requestId: string): ErrorResponse {
    return {
      error: this.code,
      message: this.message,
      ...(this.details ? { details: [...this.details] } : {}),
      requestId,
    };
  }
}

export const errors = {
  validationFailed: (details: readonly ErrorDetail[]): AppError =>
    new AppError('validation_failed', 'The request did not match the expected shape.', details),

  /**
   * A pagination cursor that does not name a row of the caller's own condominium.
   *
   * Deliberately the same answer whether the identifier belongs to another condominium or to nothing
   * at all. Distinguishing the two would turn the cursor into a way of asking "does this id exist
   * somewhere in the system", which is the disclosure that answering 404 instead of 403 exists to
   * prevent — the same leak through a different parameter.
   */
  invalidCursor: (): AppError =>
    new AppError('validation_failed', 'The cursor is not valid for this collection.', [
      { path: 'query.cursor', message: 'unknown cursor' },
    ]),

  sessionMissing: (): AppError =>
    new AppError(
      'session_missing',
      'No identity was presented. In mock mode send the X-Trocas-Dev-User and X-Trocas-Dev-Condominium headers.',
    ),

  sessionInvalid: (): AppError =>
    new AppError('session_invalid', 'The identity presented does not match an active seeded user.'),

  sessionAmbiguous: (): AppError =>
    new AppError(
      'session_ambiguous',
      'That seed user exists in more than one condominium. Send X-Trocas-Dev-Condominium to say which one.',
    ),

  forbiddenRole: (): AppError =>
    new AppError('forbidden_role', 'Your role is not allowed to perform this action.'),

  /** For an object the caller can already see but may not change (a neighbour's listing). */
  forbidden: (): AppError =>
    new AppError('forbidden', 'You are not allowed to do this to that object.'),

  /**
   * Used both for "does not exist" and for "exists in another condominium". The caller cannot tell
   * the two apart, and that is the whole idea.
   */
  notFound: (): AppError => new AppError('not_found', 'Not found.'),

  conflict: (message: string): AppError => new AppError('conflict', message),

  ruleViolation: (message: string): AppError => new AppError('rule_violation', message),

  rateLimited: (): AppError =>
    new AppError('rate_limited', 'Too many requests. Slow down and try again shortly.'),

  internal: (): AppError =>
    new AppError('internal_error', 'Something failed on our side. The details are in the log.'),
} as const;
