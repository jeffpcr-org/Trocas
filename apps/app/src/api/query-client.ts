import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api-error';

const MAX_RETRIES = 2;

/**
 * Retries what a retry can fix (network, timeout, 5xx, 429) and nothing else. A 400, 401, 403 or 404
 * will answer the same way every time, and retrying them only delays the message the person needs.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) return false;
  if (error instanceof ApiError) return !error.isPermanent && error.code !== 'invalid_response';
  return false;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        staleTime: 30_000,
      },
      mutations: {
        // A write is never retried automatically: the first attempt may have succeeded on the server
        // and only the answer was lost.
        retry: false,
      },
    },
  });
}
