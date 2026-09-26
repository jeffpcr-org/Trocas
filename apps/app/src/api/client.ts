import {
  DEV_CONDOMINIUM_HEADER,
  DEV_USER_HEADER,
  errorResponseSchema,
  externalIdSchema,
} from '@trocas/contract';
import type { z } from 'zod';
import { config } from '@/config/env';
import { ApiError } from './api-error';

/**
 * The mocked identity of the development session (RFC §6): which seeded user the app is acting as.
 *
 * Both ids are required because the seed data reuses user ids across condominiums — `usr_clara`
 * exists in both — and the API answers `session_ambiguous` to a user id alone. The selector that
 * produces this value only exists while `GET /health` reports `authMode: 'mock'`.
 */
export interface DevIdentity {
  readonly externalUserId: string;
  readonly condominiumExternalId: string;
}

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export interface RequestOptions<T> {
  readonly method?: HttpMethod;
  /**
   * A constant path such as `/api/v1/me`. Put a dynamic id in with `pathSegment()`, never by
   * concatenating raw text into the path.
   */
  readonly path: `/${string}`;
  readonly query?: Readonly<Record<string, string | number | boolean | undefined>>;
  readonly body?: unknown;
  /** The contract schema the response must match. Nothing unvalidated reaches a screen. */
  readonly schema: z.ZodType<T>;
  /**
   * Non-2xx statuses whose body is still a normal answer. `GET /health` replies 503 with a valid
   * body when the database is down, and that is information, not an error.
   */
  readonly acceptStatuses?: readonly number[];
  readonly identity?: DevIdentity | null;
  /** React Query passes one, so leaving a screen cancels its request. */
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 10_000;

/** Unreserved URL characters plus `/` and percent-escapes: the whole alphabet a path needs. */
const SAFE_PATH = /^\/(?!\/)(?:[A-Za-z0-9\-._~]|%[0-9A-Fa-f]{2}|\/(?!\/))*$/;

/** Encodes one dynamic path segment: `/api/v1/residents/${pathSegment(id)}`. */
export function pathSegment(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Resolves `path` against the configured API origin and refuses anything that would leave it.
 *
 * `new URL('//attacker.example/x', base)` is a different host, and `..` walks out of the API's path
 * space — so the path is checked against an allowlist first, and the resulting origin is compared
 * with the configured one afterwards. Either check alone would be enough today; both together keep
 * it true after someone edits one of them.
 */
export function buildUrl(
  path: string,
  query?: RequestOptions<unknown>['query'],
  base: URL = config.apiUrl,
): URL {
  if (
    !SAFE_PATH.test(path) ||
    path.split('/').some((segment) => segment === '..' || segment === '.')
  ) {
    throw new Error(`Refusing to build a request for an unsafe path: ${JSON.stringify(path)}`);
  }

  const url = new URL(path, base);
  if (url.origin !== base.origin) {
    throw new Error('Refusing to send a request outside the configured API origin.');
  }

  for (const [key, value] of Object.entries(query ?? {})) {
    // searchParams encodes the value; building the query string by hand would not.
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  return url;
}

function identityHeaders(identity: DevIdentity | null | undefined): Record<string, string> {
  if (identity == null) return {};
  // Validated before it is sent, even though we produced it: it will come from storage one day, and
  // a header value is a sink like any other.
  return {
    [DEV_USER_HEADER]: externalIdSchema.parse(identity.externalUserId),
    [DEV_CONDOMINIUM_HEADER]: externalIdSchema.parse(identity.condominiumExternalId),
  };
}

/**
 * Sends one request to the Trocas API and returns its body, validated against the contract.
 *
 * Every failure becomes an `ApiError` with a stable code. A cancelled request (the caller's `signal`)
 * is re-thrown untouched, because React Query expects to see the abort itself.
 */
export async function apiRequest<T>(options: RequestOptions<T>): Promise<T> {
  const url = buildUrl(options.path, options.query);
  // Built before the try below, so a malformed identity fails as what it is — a programming error —
  // instead of being caught and reported as a network problem.
  const headers = {
    accept: 'application/json',
    ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
    ...identityHeaders(options.identity),
  };

  // Already cancelled: nothing is sent at all, rather than trusting fetch to notice in time.
  // Checked by hand because React Native's AbortSignal polyfill has no `throwIfAborted()`.
  if (options.signal?.aborted) throw abortError();

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  const forwardAbort = () => controller.abort();
  options.signal?.addEventListener('abort', forwardAbort);

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
      // The API does not use cookies, and the mocked identity travels in headers. Sending ambient
      // browser credentials along would only widen what a cross-site request could carry.
      credentials: 'omit',
    });
  } catch (error) {
    if (timedOut) throw new ApiError('timeout', null, `No answer from ${url.origin} in time.`);
    if (options.signal?.aborted) throw error;
    throw new ApiError('network_error', null, `Could not reach ${url.origin}.`);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', forwardAbort);
  }

  const requestId = response.headers.get('x-request-id');
  const body = await readJson(response);
  const accepted = response.ok || (options.acceptStatuses ?? []).includes(response.status);

  if (!accepted) {
    const parsed = errorResponseSchema.safeParse(body);
    if (parsed.success) {
      throw new ApiError(
        parsed.data.error,
        response.status,
        parsed.data.message,
        parsed.data.requestId,
      );
    }
    throw new ApiError(
      'invalid_response',
      response.status,
      `HTTP ${response.status} without a recognisable error body.`,
      requestId,
    );
  }

  const parsed = options.schema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new ApiError(
      'invalid_response',
      response.status,
      `Response does not match the contract at "${issue?.path.join('.') ?? ''}": ${issue?.message ?? ''}`,
      requestId,
    );
  }
  return parsed.data;
}

/** The shape React Query recognises as a cancellation. `DOMException` is not available everywhere. */
function abortError(): Error {
  const error = new Error('The request was cancelled.');
  error.name = 'AbortError';
  return error;
}

/** `undefined` for an empty body, a unique marker for a body that is not JSON. */
const NOT_JSON = Symbol('not-json');

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === '') return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    // Not swallowed: the marker fails every schema, so the caller gets `invalid_response`.
    return NOT_JSON;
  }
}
