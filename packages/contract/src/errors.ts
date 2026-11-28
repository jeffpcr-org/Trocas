import { z } from 'zod';

/**
 * Stable error codes. The client switches on the code and decides what the person reads, so the
 * pt-BR wording lives in the clients and can change without touching the API.
 *
 * `message` exists for the developer reading a terminal, not for the interface, and never carries
 * an internal detail: no stack trace, no file path, no SQL, no configuration value.
 */
export const ERROR_CODES = [
  /** Input failed schema validation. `details` says which field. */
  'validation_failed',
  /** No identity was presented at all. */
  'session_missing',
  /** An identity was presented but could not be resolved to an active seeded user. */
  'session_invalid',
  /**
   * The seed user id exists in more than one condominium, so the identity is ambiguous. Only
   * reachable in mock mode, and answered rather than guessed.
   */
  'session_ambiguous',
  /** The role is not allowed to perform this action. */
  'forbidden_role',
  /**
   * The caller is in the right condominium and has the right role, but is not allowed to act on this
   * particular object — editing a neighbour's listing, for instance. Only used where the object is
   * already visible to the caller; where its very existence is private the answer is `not_found`.
   */
  'forbidden',
  /**
   * The object does not exist — or exists in another condominium, which the caller is not told
   * apart from the first case. A 403 here would confirm the id exists somewhere.
   */
  'not_found',
  /** An invalid state transition, or a unique constraint that says this already happened. */
  'conflict',
  /** Well-formed input that breaks a business rule. */
  'rule_violation',
  /** Too many requests. */
  'rate_limited',
  /** Something failed on our side. The detail is in the log, under the same requestId. */
  'internal_error',
] as const;

export const errorCodeSchema = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

/**
 * One failed field. `path` is the location inside the request body, as a dotted path.
 * Never echoes the value that failed: it may be exactly the thing that should not be logged.
 */
export const errorDetailSchema = z.strictObject({
  path: z.string(),
  message: z.string(),
});

export const errorResponseSchema = z.strictObject({
  error: errorCodeSchema,
  message: z.string(),
  details: z.array(errorDetailSchema).optional(),
  /** Correlates this response with the server log line that explains it. */
  requestId: z.string(),
});

export type ErrorResponse = z.infer<typeof errorResponseSchema>;
