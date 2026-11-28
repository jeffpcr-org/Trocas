import { publicResidentSchema, residentsListResponseSchema } from '@trocas/contract';
import { afterAll, describe, expect, it } from 'vitest';
import {
  actingAs,
  CLARA,
  HORIZONTE,
  someResidentIdIn,
  startTestServer,
  testDatabase,
} from './helpers.js';

/**
 * Reading neighbours (F08, T-A03, RN22).
 *
 * The privacy assertions here lean on the contract schemas being strict. `publicResidentSchema`
 * rejects unknown keys, so validating a real response against it fails the moment a field leaks into
 * the output — which is the failure that matters, because the field that leaks will be one added
 * months from now by somebody who never opened this file.
 */
const server = await startTestServer();
const database = testDatabase();

afterAll(async () => {
  await server.app.close();
  await server.database.$disconnect();
  await database.$disconnect();
});

const asClara = { headers: actingAs(CLARA, HORIZONTE) };

describe('the neighbours list', () => {
  it('returns the other 59 residents of the condominium, not the caller', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/residents?limit=100',
      ...asClara,
    });

    expect(response.statusCode).toBe(200);
    const page = residentsListResponseSchema.parse(response.json());

    // 60 seeded users in the towers, minus Clara herself.
    expect(page.items).toHaveLength(59);
    expect(page.nextCursor).toBeNull();

    const names = page.items.map((item) => item.displayName);
    expect(names).toContain('Seu Joao');
  });

  it('never carries personal data (RN22, §10.2)', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/residents?limit=100',
      ...asClara,
    });

    // Asserted on the raw body rather than the parsed object: a leak nested somewhere unexpected is
    // still a leak, and the schema check below only covers the shape we thought to describe.
    expect(response.body).not.toContain('@horizonte.local');
    expect(response.body).not.toContain('email');
    expect(response.body).not.toContain('fullName');
    expect(response.body).not.toContain('externalUserId');
    expect(response.body).not.toContain('mockUnitLabel');
  });

  it('masks the unit until the resident chooses otherwise (RN23)', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/residents?limit=100',
      ...asClara,
    });

    const page = residentsListResponseSchema.parse(response.json());
    expect(page.items.every((item) => item.unit === null)).toBe(true);

    // The location is present, because a tower name locates a neighbour socially without being an
    // address.
    expect(page.items.every((item) => item.location !== null)).toBe(true);
  });

  it('reports no reviews rather than a zero score (RN16)', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/residents?limit=5',
      ...asClara,
    });

    const page = residentsListResponseSchema.parse(response.json());
    for (const item of page.items) {
      expect(item.reputation).toEqual({ average: null, total: 0, state: 'no_reviews' });
      expect(item.completedExchanges).toBe(0);
    }
  });

  it('paginates without repeating or skipping', async () => {
    const first = await server.app.inject({
      method: 'GET',
      url: '/api/v1/residents?limit=10',
      ...asClara,
    });
    const firstPage = residentsListResponseSchema.parse(first.json());

    expect(firstPage.items).toHaveLength(10);
    expect(firstPage.nextCursor).not.toBeNull();

    const second = await server.app.inject({
      method: 'GET',
      url: `/api/v1/residents?limit=10&cursor=${String(firstPage.nextCursor)}`,
      ...asClara,
    });
    const secondPage = residentsListResponseSchema.parse(second.json());

    expect(secondPage.items).toHaveLength(10);
    const firstIds = firstPage.items.map((item) => item.id);
    const secondIds = secondPage.items.map((item) => item.id);
    expect(firstIds.filter((id) => secondIds.includes(id))).toEqual([]);
  });

  it('refuses a page larger than the cap', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/residents?limit=101',
      ...asClara,
    });

    expect(response.statusCode).toBe(400);
    expect(response.json<{ error: string }>().error).toBe('validation_failed');
  });

  it('refuses an unknown query parameter instead of ignoring it', async () => {
    const response = await server.app.inject({
      method: 'GET',
      // A client sending this has a bug, or is probing. Either way the useful answer names the field.
      url: '/api/v1/residents?condominiumId=condo_ruas_60',
      ...asClara,
    });

    expect(response.statusCode).toBe(400);
    const body = response.json<{ error: string; details: { path: string }[] }>();
    expect(body.error).toBe('validation_failed');
    expect(body.details.some((detail) => detail.path.startsWith('query'))).toBe(true);
  });
});

describe('one neighbour', () => {
  it('matches the public profile contract exactly', async () => {
    const joaoId = await someResidentIdIn(database, HORIZONTE, CLARA);

    const response = await server.app.inject({
      method: 'GET',
      url: `/api/v1/residents/${joaoId}`,
      ...asClara,
    });

    expect(response.statusCode).toBe(200);
    // Strict schema: an extra field fails this line.
    expect(() => publicResidentSchema.parse(response.json())).not.toThrow();
  });

  it('refuses an identifier that is not a UUID', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/residents/not-a-uuid',
      ...asClara,
    });

    expect(response.statusCode).toBe(400);
    expect(response.json<{ error: string }>().error).toBe('validation_failed');
  });

  it('answers 404 for a well-formed identifier that belongs to nobody', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/residents/0192f3a1-0000-7000-8000-000000000000',
      ...asClara,
    });

    expect(response.statusCode).toBe(404);
  });

  it('finds Seu Joao by the id the list gave for him', async () => {
    const list = await server.app.inject({
      method: 'GET',
      url: '/api/v1/residents?limit=100',
      ...asClara,
    });
    const page = residentsListResponseSchema.parse(list.json());
    const joao = page.items.find((item) => item.displayName === 'Seu Joao');
    expect(joao).toBeDefined();

    const response = await server.app.inject({
      method: 'GET',
      url: `/api/v1/residents/${String(joao?.id)}`,
      ...asClara,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json<{ displayName: string }>().displayName).toBe('Seu Joao');
  });
});

describe('the caller cannot choose the tenant', () => {
  it('ignores nothing and accepts nothing: there is no way to name a condominium', async () => {
    // Every attempt to express "read the other condominium" is either refused as an unknown field or
    // has no effect, because the tenant is never taken from the request.
    const attempts = [
      '/api/v1/residents?condominium=condo_ruas_60',
      '/api/v1/residents?condominiumId=condo_ruas_60',
      '/api/v1/residents?tenant=condo_ruas_60',
    ];

    for (const url of attempts) {
      const response = await server.app.inject({ method: 'GET', url, ...asClara });
      expect(response.statusCode).toBe(400);
    }
  });
});
