import { healthResponseSchema, type HealthResponse } from '@trocas/contract';
import { apiRequest } from '../client';

/**
 * `GET /health` — liveness, database reachability and the identity mode.
 *
 * 503 is accepted as an answer: it means "the API is up but the database is not", and the body says
 * so. Only a missing or malformed answer is an error.
 */
export function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest({
    path: '/health',
    schema: healthResponseSchema,
    acceptStatuses: [503],
    timeoutMs: 5_000,
    signal,
  });
}
