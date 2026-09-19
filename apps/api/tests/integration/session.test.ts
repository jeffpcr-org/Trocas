import { currentUserSchema } from '@trocas/contract';
import { afterAll, describe, expect, it } from 'vitest';
import { actingAs, ANA, CLARA, HORIZONTE, JARDINS, startTestServer } from './helpers.js';

/**
 * The mocked identity (A2, RFC §6).
 *
 * The case that matters most is the ambiguous one. `usr_clara` is a resident of both seeded
 * condominiums, so a request naming only the user is a request that identifies two different people.
 * Answering it by picking one would be a cross-tenant leak that every other test would pass.
 */
const server = await startTestServer();

afterAll(async () => {
  await server.app.close();
  await server.database.$disconnect();
});

describe('resolving an identity', () => {
  it('answers 401 when no identity is presented', async () => {
    const response = await server.app.inject({ method: 'GET', url: '/api/v1/me' });

    expect(response.statusCode).toBe(401);
    expect(response.json<{ error: string }>().error).toBe('session_missing');
  });

  it('answers 401 for a user that was never seeded', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: actingAs('usr_nobody', HORIZONTE),
    });

    expect(response.statusCode).toBe(401);
    expect(response.json<{ error: string }>().error).toBe('session_invalid');
  });

  it('answers 401 rather than guessing when the user exists in both condominiums', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: actingAs(CLARA),
    });

    expect(response.statusCode).toBe(401);
    expect(response.json<{ error: string }>().error).toBe('session_ambiguous');
  });

  it('answers 401 for a malformed user header', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/me',
      // Shell metacharacters and a quote: the header is a parameter of a prepared statement, so this
      // is refused by the schema long before it reaches the database.
      headers: actingAs("usr_clara'; DROP TABLE user_account; --", HORIZONTE),
    });

    expect(response.statusCode).toBe(401);
    expect(response.json<{ error: string }>().error).toBe('session_invalid');
  });

  it('resolves the towers Clara when the condominium is given', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: actingAs(CLARA, HORIZONTE),
    });

    expect(response.statusCode).toBe(200);
    const body = currentUserSchema.parse(response.json());
    expect(body.externalUserId).toBe(CLARA);
    expect(body.condominium.externalId).toBe(HORIZONTE);
    expect(body.unit.code).toBe('A-201');
    expect(body.role).toBe('resident');
  });

  it('resolves the streets Clara as a different person entirely', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: actingAs(CLARA, JARDINS),
    });

    expect(response.statusCode).toBe(200);
    const body = currentUserSchema.parse(response.json());
    expect(body.condominium.externalId).toBe(JARDINS);
    expect(body.unit.code).toBe('AC-10');
    expect(body.unit.location.type).toBe('street');
  });

  it('reads the role from the database, not from the request', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: {
        ...actingAs(CLARA, HORIZONTE),
        // A client claiming to be the building manager. The header is not consulted: the role comes
        // from Clara's row.
        'x-trocas-dev-role': 'manager',
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json<{ role: string }>().role).toBe('resident');
  });

  it('recognises Ana as the manager of her condominium', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: actingAs(ANA, HORIZONTE),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json<{ role: string }>().role).toBe('manager');
  });
});

describe('correlation', () => {
  it('echoes a request id on every response', async () => {
    const response = await server.app.inject({ method: 'GET', url: '/api/v1/me' });

    const requestId = response.headers['x-request-id'];
    expect(typeof requestId).toBe('string');
    // The same id is in the body, so a report of "it failed" is answerable from the log.
    expect(response.json<{ requestId: string }>().requestId).toBe(requestId);
  });
});
