import { healthResponseSchema } from '@trocas/contract';
import { ApiError } from './api-error';
import { apiRequest, buildUrl } from './client';
import { getHealth } from './endpoints/health';

const BASE = new URL('http://localhost:3333');

function mockFetch(status: number, body: unknown, headers: Record<string, string> = {}) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  // A fresh Response per call: a body can only be read once.
  const fn = jest.fn((_url: string, _init?: RequestInit) =>
    Promise.resolve(
      new Response(text, { status, headers: { 'content-type': 'application/json', ...headers } }),
    ),
  );
  global.fetch = fn as unknown as typeof fetch;
  return fn;
}

async function expectApiError(promise: Promise<unknown>, code: string) {
  const error: unknown = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ApiError);
  expect((error as ApiError).code).toBe(code);
  return error as ApiError;
}

describe('buildUrl', () => {
  it('resolves a path against the API origin and encodes the query', () => {
    const url = buildUrl('/api/v1/residents', { limit: 20, skillId: 'a b&c' }, BASE);
    expect(url.toString()).toBe('http://localhost:3333/api/v1/residents?limit=20&skillId=a+b%26c');
  });

  it.each([
    ['a protocol-relative path to another host', '//attacker.example/x'],
    ['a parent-directory segment', '/api/../admin'],
    ['a query smuggled into the path', '/health?x=1'],
    ['a path without a leading slash', 'health'],
    ['a backslash', '/api\\v1'],
  ])('refuses %s', (_label, path) => {
    expect(() => buildUrl(path, undefined, BASE)).toThrow(/unsafe path/);
  });
});

describe('apiRequest', () => {
  it('returns the body when it matches the contract', async () => {
    mockFetch(200, { status: 'ok', database: 'ok', authMode: 'mock' });
    await expect(getHealth()).resolves.toEqual({ status: 'ok', database: 'ok', authMode: 'mock' });
  });

  it('treats a 503 from /health as an answer, not an error', async () => {
    mockFetch(503, { status: 'degraded', database: 'unreachable', authMode: 'mock' });
    await expect(getHealth()).resolves.toMatchObject({ status: 'degraded' });
  });

  it('refuses a response with a field the contract does not know', async () => {
    mockFetch(200, { status: 'ok', database: 'ok', authMode: 'mock', version: '1.2.3' });
    await expectApiError(getHealth(), 'invalid_response');
  });

  it('refuses a body that is not JSON', async () => {
    mockFetch(200, '<html>proxy error</html>');
    await expectApiError(getHealth(), 'invalid_response');
  });

  it('maps an API error body onto its code and keeps the request id', async () => {
    mockFetch(404, { error: 'not_found', message: 'Not found.', requestId: 'req-1' });
    const error = await expectApiError(
      apiRequest({ path: '/api/v1/me', schema: healthResponseSchema }),
      'not_found',
    );
    expect(error.status).toBe(404);
    expect(error.requestId).toBe('req-1');
    expect(error.isPermanent).toBe(true);
  });

  it('reports a network failure as network_error', async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    await expectApiError(getHealth(), 'network_error');
  });

  it('sends the development identity headers only when an identity is given', async () => {
    const fetchMock = mockFetch(200, { status: 'ok', database: 'ok', authMode: 'mock' });

    await apiRequest({ path: '/health', schema: healthResponseSchema });
    await apiRequest({
      path: '/health',
      schema: healthResponseSchema,
      identity: { externalUserId: 'usr_clara', condominiumExternalId: 'condo_torres_60' },
    });

    const headersOf = (call: number) => fetchMock.mock.calls[call]?.[1]?.headers;
    expect(headersOf(0)).not.toHaveProperty('x-trocas-dev-user');
    expect(headersOf(1)).toMatchObject({
      'x-trocas-dev-user': 'usr_clara',
      'x-trocas-dev-condominium': 'condo_torres_60',
    });
  });

  it('refuses to send a malformed identity', async () => {
    const fetchMock = mockFetch(200, {});
    const error: unknown = await apiRequest({
      path: '/health',
      schema: healthResponseSchema,
      identity: { externalUserId: 'usr_clara\r\nx-evil: 1', condominiumExternalId: 'condo' },
    }).catch((caught: unknown) => caught);

    // A validation failure, not disguised as a network error.
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(ApiError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('apiRequest when the API never answers', () => {
  /** A fetch that hangs until its signal aborts, then rejects the way a real fetch does. */
  function hangingFetch() {
    const fn = jest.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('The operation was aborted.', 'AbortError')),
          );
        }),
    );
    global.fetch = fn as unknown as typeof fetch;
    return fn;
  }

  it('gives up after the timeout and reports timeout', async () => {
    hangingFetch();
    await expectApiError(
      apiRequest({ path: '/health', schema: healthResponseSchema, timeoutMs: 20 }),
      'timeout',
    );
  });

  it('re-throws the abort itself when the caller cancels, instead of inventing an error', async () => {
    hangingFetch();
    const controller = new AbortController();
    const request = apiRequest({
      path: '/health',
      schema: healthResponseSchema,
      signal: controller.signal,
    });
    controller.abort();

    const error: unknown = await request.catch((caught: unknown) => caught);
    expect(error).not.toBeInstanceOf(ApiError);
    expect((error as Error).name).toBe('AbortError');
  });

  it('does not even start a request whose signal is already aborted', async () => {
    const fetchMock = hangingFetch();
    const controller = new AbortController();
    controller.abort();

    await expect(
      apiRequest({ path: '/health', schema: healthResponseSchema, signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
