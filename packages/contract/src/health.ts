import { z } from 'zod';
import { authModeSchema } from './session.js';

/**
 * `GET /health` — the only unauthenticated route.
 *
 * It reports `authMode` because the clients need it: the seed-user selector is rendered only when
 * the API says `mock`, so the selector cannot outlive the mock. It reports nothing else — no
 * dependency versions, no file paths, no configuration, no internal state. A health check is a
 * liveness signal, not a reconnaissance endpoint.
 */
export const healthResponseSchema = z.strictObject({
  /** `degraded` means the process is up but a dependency is not. Answered with HTTP 503. */
  status: z.enum(['ok', 'degraded']),
  database: z.enum(['ok', 'unreachable']),
  authMode: authModeSchema,
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
