import type { HealthResponse } from '@trocas/contract';
import type { FastifyInstance } from 'fastify';
import { checkDatabase } from '../infra/database.js';
import type { RouteContext } from '../http/context.js';
import { defineRoute } from '../http/route-registry.js';

/**
 * `GET /health` — the only route without a session.
 *
 * It publishes `authMode` because the clients need it: the seed-user selector renders only while the
 * API reports `mock`, which means the selector cannot outlive the mock even if someone forgets to
 * remove it.
 *
 * It publishes nothing else. No dependency versions, no schema name, no uptime, no configuration
 * values — a health endpoint is the most-requested unauthenticated route in any system, and every
 * field on it is a field an attacker gets for free.
 */
export function registerHealthRoutes(app: FastifyInstance, context: RouteContext): void {
  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/health',
      scope: 'public',
      summary: 'Liveness, database reachability and identity mode',
    },
    {
      handler: async (_request, reply) => {
        const database = await checkDatabase(context.database);

        const body: HealthResponse = {
          status: database === 'ok' ? 'ok' : 'degraded',
          database,
          authMode: context.config.authMode,
        };

        // 503 when a dependency is down, so a load balancer or a colleague's script can tell the
        // difference without parsing the body.
        return reply.code(database === 'ok' ? 200 : 503).send(body);
      },
    },
  );
}
