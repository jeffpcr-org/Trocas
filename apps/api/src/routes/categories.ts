import type { FastifyInstance } from 'fastify';
import { listCategories } from '../domain/taxonomy.js';
import { requireSession, type RouteContext } from '../http/context.js';
import { defineRoute } from '../http/route-registry.js';

/**
 * The skill taxonomy.
 *
 * Declared with scope `session` rather than a tenant scope, because the data genuinely has no tenant:
 * categories are global. That distinction is recorded in the registry so the isolation suite knows
 * not to demand a tenant filter here — and so that a reviewer who disagrees has something concrete to
 * disagree with, instead of a missing filter that looks like an oversight.
 */
export function registerCategoryRoutes(app: FastifyInstance, context: RouteContext): void {
  defineRoute(
    app,
    context.registry,
    {
      method: 'GET',
      url: '/api/v1/categories',
      scope: 'session',
      summary: 'Skill categories and the skills within them (global, not per condominium)',
    },
    {
      handler: async (request) => {
        await requireSession(context, request);
        return listCategories(context.database);
      },
    },
  );
}
