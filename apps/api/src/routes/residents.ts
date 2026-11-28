import { residentParamsSchema, residentsListQuerySchema } from '@trocas/contract';
import type { FastifyInstance } from 'fastify';
import { getResident, listResidents } from '../domain/residents.js';
import { requireSession, type RouteContext } from '../http/context.js';
import { defineRoute } from '../http/route-registry.js';
import { parseOrThrow } from '../http/validate.js';

/**
 * Neighbours (F08, T-A03).
 *
 * Neither route accepts a condominium from the caller. The collection is scoped by the session, and
 * the single-object route puts the session's condominium in the same `where` clause as the id — so
 * an id from the other condominium returns `404`, indistinguishable from an id that does not exist.
 *
 * Both are declared to the route registry with a tenant scope, which is what enrols them in the
 * cross-tenant suite. A route added here without that declaration fails the registry test.
 */
export function registerResidentRoutes(app: FastifyInstance, context: RouteContext): void {
  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/residents',
      scope: 'tenant-collection',
      summary: "Neighbours in the session's condominium, public fields only",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const query = parseOrThrow(residentsListQuerySchema, request.query, 'query');

        return listResidents(context.database, session, {
          cursor: query.cursor,
          limit: query.limit,
          skillId: query.skillId,
        });
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/residents/:id',
      scope: 'tenant-object',
      probe: 'resident',
      summary: "A neighbour's public profile",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(residentParamsSchema, request.params, 'params');
        return getResident(context.database, session, params.id);
      },
    },
  );
}
