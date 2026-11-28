import { updateProfileBodySchema } from '@trocas/contract';
import type { FastifyInstance } from 'fastify';
import { getCurrentUser, getOwnProfile, updateOwnProfile } from '../domain/profile.js';
import { requireSession, type RouteContext } from '../http/context.js';
import { defineRoute } from '../http/route-registry.js';
import { parseOrThrow } from '../http/validate.js';

/**
 * The caller's own identity and profile.
 *
 * Every handler here resolves the session first and then acts on `session.userId`. There is no route
 * that takes a user id and edits that user — the caller's identity *is* the addressing scheme, which
 * removes "can this person edit that person" as a question that has to be answered correctly every
 * time.
 */
export function registerMeRoutes(app: FastifyInstance, context: RouteContext): void {
  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/me',
      scope: 'own',
      summary: "The caller's session: user, condominium, unit and role",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        return getCurrentUser(context.database, session);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/me/profile',
      scope: 'own',
      summary: "The caller's own editable profile",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        return getOwnProfile(context.database, session);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'PATCH',
      url: '/api/v1/me/profile',
      scope: 'own',
      summary: 'Display name, bio, unit visibility and skills',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        // Validated before the domain sees it, against a schema that rejects unknown fields: a
        // client sending `role` or `condominiumId` gets a 400 naming the field rather than a 200
        // that quietly ignored it.
        const patch = parseOrThrow(updateProfileBodySchema, request.body, 'body');
        return updateOwnProfile(context.database, session, patch);
      },
    },
  );
}
