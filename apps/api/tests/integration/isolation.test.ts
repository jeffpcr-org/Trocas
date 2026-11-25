import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RouteDescriptor } from '../../src/http/route-registry.js';
import {
  actingAs,
  ANA,
  BRUNO,
  CLARA,
  createMarketFixture,
  HORIZONTE,
  JARDINS,
  removeMarketData,
  someResidentIdIn,
  startTestServer,
  testDatabase,
  type MarketFixture,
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

// One listing, two exchanges, one notice, one block window, one dispute and one notification in each condominium, so the collections have something to
// keep apart and the object routes have something to probe. Removed afterwards.
const fixtures = new Map<string, MarketFixture>();

beforeAll(async () => {
  fixtures.set(HORIZONTE, await createMarketFixture(database, HORIZONTE));
  fixtures.set(JARDINS, await createMarketFixture(database, JARDINS));
});

afterAll(async () => {
  await removeMarketData(database, {
    listingIds: [...fixtures.values()].map((fixture) => fixture.listingId),
    noticeIds: [...fixtures.values()].map((fixture) => fixture.noticeId),
  });
  await server.app.close();
  await server.database.$disconnect();
  await database.$disconnect();
});

/** Produces an identifier belonging to `condominium`, for whatever the route addresses. */
async function probeIdentifier(route: RouteDescriptor, condominium: string): Promise<string> {
  const fixture = fixtures.get(condominium);

  switch (route.probe) {
    case 'resident':
      return someResidentIdIn(database, condominium, CLARA);
    case 'listing':
      if (fixture === undefined) throw new Error(`no fixture for ${condominium}`);
      return fixture.listingId;
    case 'exchange':
      if (fixture === undefined) throw new Error(`no fixture for ${condominium}`);
      return fixture.exchangeId;
    case 'notice':
      if (fixture === undefined) throw new Error(`no fixture for ${condominium}`);
      return fixture.noticeId;
    case 'blockWindow':
      if (fixture === undefined) throw new Error(`no fixture for ${condominium}`);
      return fixture.blockWindowId;
    case 'dispute':
      if (fixture === undefined) throw new Error(`no fixture for ${condominium}`);
      return fixture.disputeId;
    case 'notification':
      if (fixture === undefined) throw new Error(`no fixture for ${condominium}`);
      return fixture.notificationId;
    case undefined:
      throw new Error(`${route.method} ${route.url} declares no probe`);
  }
}

/**
 * Who the suite acts as for a route: the role the route requires, or an ordinary resident. Acting as
 * Clara on a manager route would prove only that residents are refused, not that the manager's own
 * view stops at the condominium's edge.
 */
function actor(route: RouteDescriptor): string {
  return route.role === 'manager' ? ANA : CLARA;
}

async function collectionIds(route: RouteDescriptor, condominium: string): Promise<string[]> {
  const response = await server.app.inject({
    method: route.method,
    url: `${route.url}?limit=100`,
    headers: actingAs(actor(route), condominium),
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
        headers: actingAs(actor(route), HORIZONTE),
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
        headers: actingAs(actor(route), JARDINS),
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
      headers: actingAs(actor(route), HORIZONTE),
    });

    // The tenant is a server-side concern. A client that can read it is a client that will eventually
    // try to send it.
    expect(response.body).not.toContain('condominiumId');
  });
});

describe('an action on an object in another condominium is refused', () => {
  const actionRoutes = server.registry.withScope('tenant-action');

  it('there is at least one route of this kind to check', () => {
    expect(actionRoutes.length).toBeGreaterThan(0);
  });

  it.each(actionRoutes)(
    '$method $url answers 404 for an id from the other condominium',
    async (route) => {
      const foreignId = await probeIdentifier(route, JARDINS);

      const response = await server.app.inject({
        method: route.method,
        url: route.url.replace(':id', foreignId),
        headers: actingAs(actor(route), HORIZONTE),
        // A body that passes validation, so a 404 here means "not found", not "invalid".
        ...(route.samplePayload === undefined ? {} : { payload: route.samplePayload as object }),
      });

      expect(response.statusCode).toBe(404);
      expect(response.json<{ error: string }>().error).toBe('not_found');
    },
  );
});

describe('a route that requires the manager role refuses a resident (RN02)', () => {
  const managerRoutes = server.registry.all().filter((route) => route.role === 'manager');

  it('there are manager routes to check', () => {
    expect(managerRoutes.length).toBeGreaterThan(0);
  });

  it.each(managerRoutes)('$method $url answers 403 forbidden_role to a resident', async (route) => {
    // An id from the resident's *own* condominium, and a body that passes validation: the only thing
    // wrong with this request is who is asking. If the route looked at the id or the body first, a
    // resident could learn from the difference between 404 and 400 what exists.
    const fixture = fixtures.get(JARDINS);
    const id = fixture === undefined ? '' : await probeIdentifierOrNone(route, JARDINS);

    const response = await server.app.inject({
      method: route.method,
      url: route.url.replace(':id', id),
      headers: actingAs(CLARA, JARDINS),
      ...(route.samplePayload === undefined
        ? route.method === 'POST' && !route.url.includes(':id')
          ? { payload: { title: 'Aviso de teste', body: 'Corpo do aviso de teste.' } }
          : {}
        : { payload: route.samplePayload as object }),
    });

    expect(response.statusCode).toBe(403);
    expect(response.json<{ error: string }>().error).toBe('forbidden_role');
  });
});

/** A probe id when the route has one; any well-formed id otherwise. */
async function probeIdentifierOrNone(route: RouteDescriptor, condominium: string): Promise<string> {
  return route.probe === undefined
    ? '0192f3a1-0000-7000-8000-000000000000'
    : probeIdentifier(route, condominium);
}

describe('an exchange is private to its two participants (RN09)', () => {
  const exchangeRoutes = server.registry
    .withScope('tenant-object', 'tenant-action')
    .filter((route) => route.probe === 'exchange');

  it('there are exchange routes to check', () => {
    expect(exchangeRoutes.length).toBeGreaterThan(0);
  });

  it.each(exchangeRoutes)(
    '$method $url answers 404 to a neighbour who is not a participant',
    async (route) => {
      const fixture = fixtures.get(JARDINS);
      if (fixture === undefined) throw new Error('no fixture');

      // Bruno lives in the same condominium and is not part of Clara and Seu João's exchange.
      const response = await server.app.inject({
        method: route.method,
        url: route.url.replace(':id', fixture.exchangeId),
        headers: actingAs(BRUNO, JARDINS),
        ...(route.samplePayload === undefined ? {} : { payload: route.samplePayload as object }),
      });

      expect(response.statusCode).toBe(404);
    },
  );

  it('does not list it among a non-participant’s exchanges', async () => {
    const fixture = fixtures.get(JARDINS);
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/exchanges?limit=100',
      headers: actingAs(BRUNO, JARDINS),
    });

    const ids = response.json<{ items: { id: string }[] }>().items.map((item) => item.id);
    expect(ids).not.toContain(fixture?.exchangeId);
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
