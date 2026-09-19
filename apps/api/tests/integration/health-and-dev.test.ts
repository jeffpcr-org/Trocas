import { healthResponseSchema, seedUsersResponseSchema } from '@trocas/contract';
import { afterAll, describe, expect, it } from 'vitest';
import { CLARA, HORIZONTE, JARDINS, startTestServer } from './helpers.js';

const server = await startTestServer();

afterAll(async () => {
  await server.app.close();
  await server.database.$disconnect();
});

describe('GET /health', () => {
  it('reports the identity mode, without a session', async () => {
    const response = await server.app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
    const body = healthResponseSchema.parse(response.json());
    expect(body).toEqual({ status: 'ok', database: 'ok', authMode: 'mock' });
  });

  it('publishes nothing beyond those three fields', async () => {
    const response = await server.app.inject({ method: 'GET', url: '/health' });

    // The most-requested unauthenticated route in any system. Every extra field on it is
    // reconnaissance an attacker gets for free, so the inventory is asserted rather than assumed.
    expect(Object.keys(response.json<Record<string, unknown>>()).sort()).toEqual([
      'authMode',
      'database',
      'status',
    ]);
  });

  it('does not advertise the framework', async () => {
    const response = await server.app.inject({ method: 'GET', url: '/health' });

    expect(response.headers['x-powered-by']).toBeUndefined();
    // Set by helmet: stops a browser from guessing a content type.
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('GET /api/v1/dev/seed-users', () => {
  it('lists every seeded user from both condominiums', async () => {
    const response = await server.app.inject({ method: 'GET', url: '/api/v1/dev/seed-users' });

    expect(response.statusCode).toBe(200);
    const users = seedUsersResponseSchema.parse(response.json());
    expect(users).toHaveLength(120);
  });

  it('shows the two Claras as separate entries, which is why the selector exists', async () => {
    const response = await server.app.inject({ method: 'GET', url: '/api/v1/dev/seed-users' });
    const users = seedUsersResponseSchema.parse(response.json());

    const claras = users.filter((user) => user.externalUserId === CLARA);
    expect(claras).toHaveLength(2);
    expect(claras.map((clara) => clara.condominiumExternalId).sort()).toEqual(
      [HORIZONTE, JARDINS].sort(),
    );
    // The unit code distinguishes them in the picker.
    expect(new Set(claras.map((clara) => clara.unitCode)).size).toBe(2);
  });
});

describe('an unknown path', () => {
  it('answers 404 in the same error shape as everything else', async () => {
    const response = await server.app.inject({ method: 'GET', url: '/api/v1/does-not-exist' });

    expect(response.statusCode).toBe(404);
    const body = response.json<{ error: string; requestId: string }>();
    expect(body.error).toBe('not_found');
    expect(body.requestId).toBe(response.headers['x-request-id']);
  });
});
