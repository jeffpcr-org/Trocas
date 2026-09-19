import type { FastifyInstance } from 'fastify';
import { listSeedUsers } from '../domain/seed-users.js';
import type { RouteContext } from '../http/context.js';
import { defineRoute } from '../http/route-registry.js';

/**
 * Development-only routes.
 *
 * `GET /api/v1/dev/seed-users` enumerates every identity a caller may assume. There is no version of
 * production where that is acceptable, so it is not guarded — it is **absent**. The caller of this
 * function checks the identity mode and does not call it otherwise, which means in any other mode
 * there is no handler, no path, and nothing for a later refactor to re-expose by removing a check it
 * did not understand.
 *
 * That is the difference between a feature flag and a route that does not exist. A flag is a runtime
 * value somebody can set; this is a decision made at startup.
 */
export function registerDevRoutes(app: FastifyInstance, context: RouteContext): void {
  if (context.config.authMode !== 'mock') {
    throw new Error(
      'registerDevRoutes was called outside mock mode. These routes expose every seeded identity and must never be registered otherwise.',
    );
  }

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/dev/seed-users',
      scope: 'mock-only',
      summary: 'Seeded users for the development identity selector — mock mode only',
    },
    {
      handler: async () => listSeedUsers(context.database),
    },
  );
}
