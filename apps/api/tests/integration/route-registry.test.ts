import { afterAll, expect, it } from 'vitest';
import { startTestServer } from './helpers.js';

/**
 * Keeps the route registry honest.
 *
 * The cross-tenant suite is generated from the registry, so the registry being complete is what makes
 * that suite meaningful. If someone reaches for `app.get(...)` instead of `defineRoute(...)`, their
 * route exists, serves traffic, and is tested by nothing — and the isolation suite still passes, which
 * is the worst possible outcome. This test is what turns that from a silent gap into a failing build.
 *
 * ESLint blocks the same mistake at author time; this catches it at run time, including whatever a
 * future plugin adds.
 */
const server = await startTestServer();

afterAll(async () => {
  await server.app.close();
  await server.database.$disconnect();
});

const key = (route: { method: string; url: string }): string => `${route.method} ${route.url}`;

it('every route Fastify serves is declared in the registry', () => {
  const declared = new Set(server.registry.all().map(key));
  const undeclared = server.registeredRoutes.map(key).filter((route) => !declared.has(route));

  expect(
    undeclared,
    'These routes were registered with Fastify directly. Use defineRoute() so they join the cross-tenant suite.',
  ).toEqual([]);
});

it('every route in the registry is actually served', () => {
  const served = new Set(server.registeredRoutes.map(key));
  const missing = server.registry
    .all()
    .map(key)
    .filter((route) => !served.has(route));

  expect(missing, 'Declared in the registry but not reachable.').toEqual([]);
});

it('declares the Sprint 1 surface and nothing more', () => {
  // A deliberate inventory. Adding a route is a decision, so it should require editing this list and
  // noticing that you did.
  expect(server.registry.all().map(key).sort()).toEqual([
    'GET /api/v1/categories',
    'GET /api/v1/dev/seed-users',
    'GET /api/v1/me',
    'GET /api/v1/me/profile',
    'GET /api/v1/residents',
    'GET /api/v1/residents/:id',
    'GET /health',
    'PATCH /api/v1/me/profile',
  ]);
});
