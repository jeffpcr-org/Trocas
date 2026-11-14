import {
  createNoticeBodySchema,
  logExchangesQuerySchema,
  noticeParamsSchema,
  noticesListQuerySchema,
  rankingQuerySchema,
  updateNoticeBodySchema,
} from '@trocas/contract';
import type { FastifyInstance } from 'fastify';
import { getRanking, listLogExchanges } from '../domain/manager.js';
import {
  createNotice,
  listAllNotices,
  listPublishedNotices,
  unpublishNotice,
  updateNotice,
} from '../domain/notices.js';
import { requireRole, requireSession, type RouteContext } from '../http/context.js';
import { defineRoute } from '../http/route-registry.js';
import { parseOrThrow } from '../http/validate.js';

/**
 * The manager's panel and the notice board (epic F).
 *
 * Every route under `/manager` resolves the session, then checks the role, and only then looks at the
 * request: a resident is answered `403` before the body, the path or the query is even validated, so
 * nothing about what exists can be learned by a caller who is not allowed to ask.
 *
 * The role is one of the three questions in RFC §8.1. The other two — *which condominium* and *which
 * object* — are answered by the domain functions, in the query that reads the row. Declaring
 * `role: 'manager'` here is what makes the isolation suite test the role as well as the tenant.
 */
export function registerManagerRoutes(app: FastifyInstance, context: RouteContext): void {
  // --- What residents read ------------------------------------------------

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/notices',
      scope: 'tenant-collection',
      summary: "Notices the manager has published to the session's condominium",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const query = parseOrThrow(noticesListQuerySchema, request.query, 'query');
        return listPublishedNotices(context.database, session, query);
      },
    },
  );

  // --- The manager's panel ------------------------------------------------

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/manager/ranking',
      scope: 'tenant-collection',
      role: 'manager',
      summary: 'Most active residents of the condominium in a period',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const query = parseOrThrow(rankingQuerySchema, request.query, 'query');
        return getRanking(context.database, session, query);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/manager/exchanges',
      scope: 'tenant-collection',
      role: 'manager',
      summary: "The condominium's exchange log: states and dates, never content",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const query = parseOrThrow(logExchangesQuerySchema, request.query, 'query');
        return listLogExchanges(context.database, session, query);
      },
    },
  );

  // --- Writing notices ----------------------------------------------------

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/manager/notices',
      scope: 'tenant-collection',
      role: 'manager',
      summary: 'Every notice, published or taken down',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const query = parseOrThrow(noticesListQuerySchema, request.query, 'query');
        return listAllNotices(context.database, session, query);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/manager/notices',
      scope: 'own',
      role: 'manager',
      summary: 'Publishes a notice to the condominium',
    },
    {
      handler: async (request, reply) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const body = parseOrThrow(createNoticeBodySchema, request.body, 'body');
        const created = await createNotice(context.database, session, body);
        return reply.code(201).send(created);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'PATCH',
      url: '/api/v1/manager/notices/:id',
      scope: 'tenant-action',
      role: 'manager',
      probe: 'notice',
      samplePayload: { title: 'Aviso corrigido' },
      summary: 'Edits a notice that is still published',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const params = parseOrThrow(noticeParamsSchema, request.params, 'params');
        const patch = parseOrThrow(updateNoticeBodySchema, request.body, 'body');
        return updateNotice(context.database, session, params.id, patch);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/manager/notices/:id/unpublish',
      scope: 'tenant-action',
      role: 'manager',
      probe: 'notice',
      summary: 'Takes a notice down',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const params = parseOrThrow(noticeParamsSchema, request.params, 'params');
        return unpublishNotice(context.database, session, params.id);
      },
    },
  );
}
