import {
  blockWindowParamsSchema,
  blockWindowsListQuerySchema,
  createBlockWindowBodySchema,
} from '@trocas/contract';
import type { FastifyInstance } from 'fastify';
import {
  closeBlockWindow,
  createBlockWindow,
  listAllBlockWindows,
  listUpcomingBlockWindows,
} from '../domain/block-windows.js';
import { requireRole, requireSession, type RouteContext } from '../http/context.js';
import { defineRoute } from '../http/route-registry.js';
import { parseOrThrow } from '../http/validate.js';

/**
 * Block windows (epic G, F13): the manager suspends new exchanges for a period, and residents read
 * why and until when.
 *
 * As in the rest of the manager's panel, a `/manager` route resolves the session and checks the role
 * before it looks at the request, so a resident is answered `403` without learning anything from
 * validation. The condominium and the object are checked by the domain, in the query.
 */
export function registerBlockWindowRoutes(app: FastifyInstance, context: RouteContext): void {
  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/block-windows',
      scope: 'tenant-collection',
      summary: 'Block windows in force or still to come in the session’s condominium',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const query = parseOrThrow(blockWindowsListQuerySchema, request.query, 'query');
        return listUpcomingBlockWindows(context.database, session, query);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/manager/block-windows',
      scope: 'tenant-collection',
      role: 'manager',
      summary: 'Every block window, past, current and scheduled',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const query = parseOrThrow(blockWindowsListQuerySchema, request.query, 'query');
        return listAllBlockWindows(context.database, session, query);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/manager/block-windows',
      scope: 'own',
      role: 'manager',
      summary: 'Suspends new exchanges in the condominium for a period',
    },
    {
      handler: async (request, reply) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const body = parseOrThrow(createBlockWindowBodySchema, request.body, 'body');
        const created = await createBlockWindow(context.database, session, body);
        return reply.code(201).send(created);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/manager/block-windows/:id/close',
      scope: 'tenant-action',
      role: 'manager',
      probe: 'blockWindow',
      summary: 'Ends a block window early, or calls off one that has not started',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const params = parseOrThrow(blockWindowParamsSchema, request.params, 'params');
        return closeBlockWindow(context.database, session, params.id);
      },
    },
  );
}
