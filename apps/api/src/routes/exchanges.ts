import {
  cancelExchangeBodySchema,
  createExchangeBodySchema,
  declineExchangeBodySchema,
  exchangeParamsSchema,
  exchangesListQuerySchema,
  reviewExchangeBodySchema,
  scheduleExchangeBodySchema,
  sendMessageBodySchema,
} from '@trocas/contract';
import type { FastifyInstance } from 'fastify';
import {
  acceptExchange,
  cancelExchange,
  confirmExchange,
  createExchange,
  declineExchange,
  getExchange,
  listExchanges,
  listMessages,
  reviewExchange,
  listScheduleHistory,
  scheduleExchange,
  sendMessage,
} from '../domain/exchanges.js';
import { requireSession, type RouteContext } from '../http/context.js';
import { defineRoute } from '../http/route-registry.js';
import { parseOrThrow } from '../http/validate.js';

/**
 * Exchanges, their chat and their reviews (epics C and D).
 *
 * Every route that addresses an exchange is authorised by the domain function through the
 * participant filter — being in the condominium is not enough, being one of the two people is. The
 * manager has no route here at all: the only path to a conversation is an open dispute (RN09), and
 * disputes arrive in a later sprint.
 */
export function registerExchangeRoutes(app: FastifyInstance, context: RouteContext): void {
  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/exchanges',
      scope: 'tenant-collection',
      summary: "The caller's own exchanges, optionally one group of them",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const query = parseOrThrow(exchangesListQuerySchema, request.query, 'query');
        return listExchanges(context.database, session, query);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/exchanges/:id',
      scope: 'tenant-object',
      probe: 'exchange',
      summary: 'One exchange the caller takes part in',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(exchangeParamsSchema, request.params, 'params');
        return getExchange(context.database, session, params.id);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/exchanges',
      scope: 'own',
      summary: "Opens an exchange on a neighbour's listing",
    },
    {
      handler: async (request, reply) => {
        const session = await requireSession(context, request);
        const body = parseOrThrow(createExchangeBodySchema, request.body, 'body');
        const created = await createExchange(context.database, session, body);
        return reply.code(201).send(created);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/exchanges/:id/accept',
      scope: 'tenant-action',
      probe: 'exchange',
      summary: 'The listing author accepts a request',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(exchangeParamsSchema, request.params, 'params');
        return acceptExchange(context.database, session, params.id);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/exchanges/:id/decline',
      scope: 'tenant-action',
      probe: 'exchange',
      samplePayload: { reason: 'Não consigo nessa semana' },
      summary: 'The listing author declines a request, with a reason',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(exchangeParamsSchema, request.params, 'params');
        const body = parseOrThrow(declineExchangeBodySchema, request.body, 'body');
        return declineExchange(context.database, session, params.id, body.reason);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/exchanges/:id/cancel',
      scope: 'tenant-action',
      probe: 'exchange',
      samplePayload: { reason: 'Surgiu um imprevisto' },
      summary: 'Cancels an exchange, with a reason both sides can read',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(exchangeParamsSchema, request.params, 'params');
        const body = parseOrThrow(cancelExchangeBodySchema, request.body, 'body');
        return cancelExchange(context.database, session, params.id, body.reason);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/exchanges/:id/schedule',
      scope: 'tenant-action',
      probe: 'exchange',
      samplePayload: { scheduledFor: '2999-01-01T12:00:00.000Z', place: 'Hall de entrada' },
      summary: 'Sets the date and place of an accepted exchange',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(exchangeParamsSchema, request.params, 'params');
        const body = parseOrThrow(scheduleExchangeBodySchema, request.body, 'body');
        return scheduleExchange(context.database, session, params.id, body);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/exchanges/:id/schedule-history',
      scope: 'tenant-object',
      probe: 'exchange',
      summary: 'Every date and place set for an exchange, with who set it and when',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(exchangeParamsSchema, request.params, 'params');
        return listScheduleHistory(context.database, session, params.id);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/exchanges/:id/confirm',
      scope: 'tenant-action',
      probe: 'exchange',
      summary: 'A participant confirms the service happened',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(exchangeParamsSchema, request.params, 'params');
        return confirmExchange(context.database, session, params.id);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/exchanges/:id/review',
      scope: 'tenant-action',
      probe: 'exchange',
      samplePayload: { score: 5, comment: 'Tudo certo' },
      summary: 'Reviews the other participant of a completed exchange',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(exchangeParamsSchema, request.params, 'params');
        const body = parseOrThrow(reviewExchangeBodySchema, request.body, 'body');
        return reviewExchange(context.database, session, params.id, body);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/exchanges/:id/messages',
      scope: 'tenant-object',
      probe: 'exchange',
      summary: "An exchange's conversation, readable by its two participants only",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(exchangeParamsSchema, request.params, 'params');
        return listMessages(context.database, session, params.id);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/exchanges/:id/messages',
      scope: 'tenant-action',
      probe: 'exchange',
      samplePayload: { body: 'Oi, tudo bem?' },
      summary: 'Sends a message in an exchange',
    },
    {
      handler: async (request, reply) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(exchangeParamsSchema, request.params, 'params');
        const body = parseOrThrow(sendMessageBodySchema, request.body, 'body');
        const message = await sendMessage(context.database, session, params.id, body);
        return reply.code(201).send(message);
      },
    },
  );
}
