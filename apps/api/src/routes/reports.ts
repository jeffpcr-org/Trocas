import { engagementReportQuerySchema } from '@trocas/contract';
import type { FastifyInstance } from 'fastify';
import { engagementReport } from '../domain/reports.js';
import { requireRole, requireSession, type RouteContext } from '../http/context.js';
import { defineRoute } from '../http/route-registry.js';
import { parseOrThrow } from '../http/validate.js';

/**
 * Reports (epic H, F15). The manager's engagement report: counts per unit and month, nothing more
 * (RN21). The app turns the same numbers into the CSV download, so there is one source of truth.
 */
export function registerReportRoutes(app: FastifyInstance, context: RouteContext): void {
  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/manager/reports/engagement',
      scope: 'tenant-collection',
      role: 'manager',
      summary: 'Listings, completed exchanges and reviews per unit and month',
    },
    {
      handler: async (request) => {
        const session = await requireSession(context, request);
        requireRole(session, 'manager');
        const query = parseOrThrow(engagementReportQuerySchema, request.query, 'query');
        return engagementReport(context.database, session, query);
      },
    },
  );
}
