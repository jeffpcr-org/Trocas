import {
  disputeParamsSchema,
  exchangeParamsSchema,
  managedDisputesQuerySchema,
  openDisputeBodySchema,
  resolveDisputeBodySchema,
} from '@trocas/contract';
import type { FastifyInstance } from 'fastify';
import {
  getManagedDispute,
  listExchangeDisputes,
  listManagedDisputes,
  openDispute,
  readDisputeChat,
  resolveDispute,
} from '../domain/disputes.js';
import { requireRole, requireSession, type RouteContext } from '../http/context.js';
import { defineRoute } from '../http/route-registry.js';
import { parseOrThrow } from '../http/validate.js';

/**
 * Disputes (epic G, F14): a participant opens one about an exchange; the manager reads the case,
 * may read the chat from inside it, and records a decision.
 *
 * The participant routes hang off the exchange and inherit its rule: a neighbour who is not one of the
 * two people gets `404` (RN09). The `/manager` routes check the role before they look at the request.
 */
export function registerDisputeRoutes(app: FastifyInstance, context: RouteContext): void {
  // --- Participants (G2) --------------------------------------------------

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/exchanges/:id/disputes',
      scope: 'tenant-object',
      probe: 'exchange',
      summary: 'The disputes about one exchange, for its participants',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(exchangeParamsSchema, request.params, 'params');
        return listExchangeDisputes(context.database, session, params.id);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/exchanges/:id/disputes',
      scope: 'tenant-action',
      probe: 'exchange',
      samplePayload: { reason: 'O serviço combinado não foi realizado.' },
      summary: 'A participant opens a dispute about an exchange',
    },
    {
      handler: async (request, reply) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(exchangeParamsSchema, request.params, 'params');
        const body = parseOrThrow(openDisputeBodySchema, request.body, 'body');
        const created = await openDispute(context.database, session, params.id, body);
        return reply.code(201).send(created);
      },
    },
  );

  // --- The manager (G3) ---------------------------------------------------

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/manager/disputes',
      scope: 'tenant-collection',
      role: 'manager',
      summary: "The condominium's disputes, pending or resolved",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const query = parseOrThrow(managedDisputesQuerySchema, request.query, 'query');
        return listManagedDisputes(context.database, session, query);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/manager/disputes/:id',
      scope: 'tenant-object',
      role: 'manager',
      probe: 'dispute',
      summary: 'One dispute and the exchange it is about, without the chat',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const params = parseOrThrow(disputeParamsSchema, request.params, 'params');
        return getManagedDispute(context.database, session, params.id);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/manager/disputes/:id/messages',
      scope: 'tenant-object',
      role: 'manager',
      probe: 'dispute',
      summary: "The exchange's chat, read from inside a pending dispute; audited",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const params = parseOrThrow(disputeParamsSchema, request.params, 'params');
        return readDisputeChat(context.database, session, params.id);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/manager/disputes/:id/resolve',
      scope: 'tenant-action',
      role: 'manager',
      probe: 'dispute',
      samplePayload: { resolution: 'Decisão registrada pelo síndico após ouvir as partes.' },
      summary: 'Records the decision on a dispute, with its justification',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const params = parseOrThrow(disputeParamsSchema, request.params, 'params');
        const body = parseOrThrow(resolveDisputeBodySchema, request.body, 'body');
        return resolveDispute(context.database, session, params.id, body);
      },
    },
  );
}
