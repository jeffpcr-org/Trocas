import { afterAll, describe, expect, it } from 'vitest';
import type { RouteDescriptor } from '../../src/http/route-registry.js';
import {
  actingAs,
  CLARA,
  HORIZONTE,
  JARDINS,
  someResidentIdIn,
  startTestServer,
  testDatabase,
} from './helpers.js';

/**
 * Cross-tenant isolation (NF02, RFC §7 and §15). The suite the RFC calls non-negotiable.
 *
 * The cases are generated from the route registry rather than written one by one, so **a new route
 * joins this suite by existing**. That is the difference that matters: a hand-written suite tests the
 * routes somebody remembered, and the route that leaks will be the one nobody remembered. A route
 * added without a tenant filter fails here on the pull request that adds it.
 *
 * The server is built at module scope so the registry is populated before Vitest collects the cases —
 * `it.each` needs the list at collection time, not inside a hook.
 */
const server = await startTestServer();
const database = testDatabase();

afterAll(async () => {
  await server.app.close();
  await server.database.$disconnect();
  await database.$disconnect();
});

/** Produces an identifier belonging to `condominium`, for whatever the route addresses. */
async function probeIdentifier(route: RouteDescriptor, condominium: string): Promise<string> {
  switch (route.probe) {
    case 'resident':
      return someResidentIdIn(database, condominium, CLARA);
    case undefined:
      throw new Error(`${route.method} ${route.url} declares no probe`);
  }
}

async function collectionIds(route: RouteDescriptor, condominium: string): Promise<string[]> {
  const response = await server.app.inject({
    method: route.method,
    url: `${route.url}?limit=100`,
    headers: actingAs(CLARA, condominium),
  });

  expect(response.statusCode).toBe(200);
  const body = response.json<{ items: { id: string }[] }>();
  return body.items.map((item) => item.id);
}

describe('an object in another condominium is not reachable', () => {
  const objectRoutes = server.registry.withScope('tenant-object');

  it('there is at least one route of this kind to check', () => {
    expect(objectRoutes.length).toBeGreaterThan(0);
  });

  it.each(objectRoutes)(
    '$method $url answers 404 for an id from the other condominium',
    async (route) => {
      const foreignId = await probeIdentifier(route, JARDINS);

      const response = await server.app.inject({
        method: route.method,
        url: route.url.replace(':id', foreignId),
        headers: actingAs(CLARA, HORIZONTE),
      });

      // 404, not 403. A 403 would confirm that the identifier exists somewhere in the system, which
      // is exactly the fact the tenant boundary exists to withhold.
      expect(response.statusCode).toBe(404);
      expect(response.json<{ error: string }>().error).toBe('not_found');
    },
  );

  it.each(objectRoutes)(
    '$method $url answers 200 for the same id from its own condominium',
    async (route) => {
      // Without this, a route that answered 404 unconditionally — because it was broken, or because
      // the probe id was wrong — would pass the test above and look like working isolation.
      const ownId = await probeIdentifier(route, JARDINS);

      const response = await server.app.inject({
        method: route.method,
        url: route.url.replace(':id', ownId),
        headers: actingAs(CLARA, JARDINS),
      });

      expect(response.statusCode).toBe(200);
    },
  );
});

describe('a collection contains only the caller’s condominium', () => {
  const collectionRoutes = server.registry.withScope('tenant-collection');

  it('there is at least one route of this kind to check', () => {
    expect(collectionRoutes.length).toBeGreaterThan(0);
  });

  it.each(collectionRoutes)(
    '$method $url returns disjoint sets to the two condominiums',
    async (route) => {
      const fromHorizonte = await collectionIds(route, HORIZONTE);
      const fromJardins = await collectionIds(route, JARDINS);

      // Both non-empty, or "disjoint" would be trivially true and prove nothing.
      expect(fromHorizonte.length).toBeGreaterThan(0);
      expect(fromJardins.length).toBeGreaterThan(0);

      const overlap = fromHorizonte.filter((id) => fromJardins.includes(id));
      expect(overlap).toEqual([]);
    },
  );

  it.each(collectionRoutes)('$method $url never exposes condominiumId', async (route) => {
    const response = await server.app.inject({
      method: route.method,
      url: `${route.url}?limit=100`,
      headers: actingAs(CLARA, HORIZONTE),
    });

    // The tenant is a server-side concern. A client that can read it is a client that will eventually
    // try to send it.
    expect(response.body).not.toContain('condominiumId');
  });
});

describe('a pagination cursor is not a way to ask about another condominium', () => {
  /**
   * The cursor is the one identifier a caller supplies that is not the object being addressed, so it
   * is the one place where "the tenant filter is in the query" is not the whole answer. No foreign
   * row can be returned, because the filter still applies — but if a cursor naming a real row of the
   * other condominium behaved differently from one naming nothing at all, the parameter would be an
   * existence oracle across the boundary, which is the same disclosure a 403 would make.
   */
  const NONEXISTENT = '0192f3a1-0000-7000-8000-000000000000';

  async function pageWithCursor(cursor: string) {
    return server.app.inject({
      method: 'GET',
      url: `/api/v1/residents?limit=5&cursor=${cursor}`,
      headers: actingAs(CLARA, HORIZONTE),
    });
  }

  it('answers identically for a foreign id and for an id that exists nowhere', async () => {
    const foreignId = await someResidentIdIn(database, JARDINS, CLARA);

    const foreign = await pageWithCursor(foreignId);
    const missing = await pageWithCursor(NONEXISTENT);

    expect(foreign.statusCode).toBe(400);
    expect(foreign.statusCode).toBe(missing.statusCode);

    // requestId differs per request by design, so it is excluded from the comparison; everything a
    // caller could learn from must match.
    const withoutRequestId = (raw: string): unknown => {
      const { requestId: _ignored, ...rest } = JSON.parse(raw) as Record<string, unknown>;
      return rest;
    };

    expect(withoutRequestId(foreign.body)).toEqual(withoutRequestId(missing.body));
  });

  it('never yields a resident of the other condominium', async () => {
    const foreignId = await someResidentIdIn(database, JARDINS, CLARA);
    const response = await pageWithCursor(foreignId);

    const returned = response.json<{ items?: { id: string }[] }>().items?.map((i) => i.id) ?? [];

    if (returned.length > 0) {
      const belongingToJardins = await database.user.count({
        where: { id: { in: returned }, condominium: { externalId: JARDINS } },
      });
      expect(belongingToJardins).toBe(0);
    }
  });

  it('still paginates with a cursor from the caller’s own condominium', async () => {
    // The fix must not break the legitimate case: a cursor the previous page handed out.
    const first = await server.app.inject({
      method: 'GET',
      url: '/api/v1/residents?limit=3',
      headers: actingAs(CLARA, HORIZONTE),
    });
    const cursor = first.json<{ nextCursor: string | null }>().nextCursor;
    expect(cursor).not.toBeNull();

    const second = await pageWithCursor(String(cursor));
    expect(second.statusCode).toBe(200);
    expect(second.json<{ items: unknown[] }>().items.length).toBeGreaterThan(0);
  });
});

describe('an anonymous caller reaches nothing (NF06)', () => {
  const protectedRoutes = server.registry.requiringSession();

  it('there is at least one protected route to check', () => {
    expect(protectedRoutes.length).toBeGreaterThan(0);
  });

  it.each(protectedRoutes)('$method $url answers 401 without identity headers', async (route) => {
    const response = await server.app.inject({
      method: route.method,
      // Any syntactically valid id: the request must be refused before anything is looked up.
      url: route.url.replace(':id', '0192f3a1-0000-7000-8000-000000000000'),
      ...(route.method === 'PATCH' ? { payload: { displayName: 'Anyone' } } : {}),
    });

    expect(response.statusCode).toBe(401);
    expect(response.json<{ error: string }>().error).toBe('session_missing');
  });
});
