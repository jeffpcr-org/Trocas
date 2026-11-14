import {
  createListingBodySchema,
  listingParamsSchema,
  listingsListQuerySchema,
  updateListingBodySchema,
} from '@trocas/contract';
import type { FastifyInstance } from 'fastify';
import {
  closeListing,
  createListing,
  getListing,
  listListings,
  updateListing,
} from '../domain/listings.js';
import { requireSession, type RouteContext } from '../http/context.js';
import { defineRoute } from '../http/route-registry.js';
import { parseOrThrow } from '../http/validate.js';

/**
 * The board (epic B). Nothing here accepts a condominium or an author from the caller: the first
 * comes from the session, the second *is* the session.
 */
export function registerListingRoutes(app: FastifyInstance, context: RouteContext): void {
  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/listings',
      scope: 'tenant-collection',
      summary: "Active listings in the session's condominium, with search and filters",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const query = parseOrThrow(listingsListQuerySchema, request.query, 'query');
        return listListings(context.database, session, query);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/listings/:id',
      scope: 'tenant-object',
      probe: 'listing',
      summary: 'One listing',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(listingParamsSchema, request.params, 'params');
        return getListing(context.database, session, params.id);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/listings',
      scope: 'own',
      summary: 'Publishes a listing as the caller',
    },
    {
      handler: async (request, reply) => {
        const session = await requireSession(context, request);
        const body = parseOrThrow(createListingBodySchema, request.body, 'body');
        const created = await createListing(context.database, session, body);
        return reply.code(201).send(created);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'PATCH',
      url: '/api/v1/listings/:id',
      scope: 'tenant-action',
      probe: 'listing',
      samplePayload: { title: 'Um título válido' },
      summary: "Edits the caller's own listing",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(listingParamsSchema, request.params, 'params');
        const patch = parseOrThrow(updateListingBodySchema, request.body, 'body');
        return updateListing(context.database, session, params.id, patch);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/listings/:id/close',
      scope: 'tenant-action',
      probe: 'listing',
      summary: "Closes the caller's own listing",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(listingParamsSchema, request.params, 'params');
        return closeListing(context.database, session, params.id);
      },
    },
  );
}
