import { notificationParamsSchema, notificationsListQuerySchema } from '@trocas/contract';
import type { FastifyInstance } from 'fastify';
import { countUnread, listNotifications, markAllRead, markRead } from '../domain/notifications.js';
import { requireSession, type RouteContext } from '../http/context.js';
import { defineRoute } from '../http/route-registry.js';
import { parseOrThrow } from '../http/validate.js';

/**
 * In-app notifications (epic E, F09). Every route reads or changes only the caller's own: the
 * condominium and the recipient are both in the query, so someone else's notification is `404`.
 */
export function registerNotificationRoutes(app: FastifyInstance, context: RouteContext): void {
  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/notifications',
      scope: 'tenant-collection',
      summary: "The caller's notifications, newest first",
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const query = parseOrThrow(notificationsListQuerySchema, request.query, 'query');
        return listNotifications(context.database, session, query);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/notifications/unread-count',
      scope: 'own',
      summary: 'How many of the caller’s notifications are unread, for the badge in the menu',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        return countUnread(context.database, session);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/notifications/:id/read',
      scope: 'tenant-action',
      probe: 'notification',
      summary: 'Marks one of the caller’s notifications as read',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        const params = parseOrThrow(notificationParamsSchema, request.params, 'params');
        return markRead(context.database, session, params.id);
      },
    },
  );

  defineRoute(
    app,
    context.registry,
    {
      method: 'POST',
      url: '/api/v1/notifications/read-all',
      scope: 'own',
      summary: 'Marks all of the caller’s notifications as read',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        return markAllRead(context.database, session);
      },
    },
  );
}
