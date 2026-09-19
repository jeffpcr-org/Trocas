import type { z } from 'zod';
import { errors, type ErrorDetail } from '../infra/errors.js';

/**
 * Validates one part of a request against a schema, or throws `validation_failed`.
 *
 * Everything crossing into the application goes through here: body, params, query, and the identity
 * headers. "Everything" includes requests from the app and the web that we wrote ourselves — a
 * client is a program running on someone else's device, and what arrives is whatever that device
 * chose to send.
 *
 * The details name the failing path and the reason, never the value that failed. The value may be
 * precisely the thing that should not appear in a response or a log.
 */
export function parseOrThrow<Schema extends z.ZodType>(
  schema: Schema,
  value: unknown,
  source: 'body' | 'params' | 'query' | 'headers',
): z.output<Schema> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw errors.validationFailed(toDetails(result.error, source));
}

function toDetails(error: z.ZodError, source: string): ErrorDetail[] {
  return error.issues.map((issue) => {
    const path = issue.path.map((segment) => String(segment)).join('.');
    return {
      path: path.length > 0 ? `${source}.${path}` : source,
      message: issue.message,
    };
  });
}
