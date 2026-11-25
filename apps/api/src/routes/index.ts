import type { FastifyInstance } from 'fastify';
import type { RouteContext } from '../http/context.js';
import { registerBlockWindowRoutes } from './block-windows.js';
import { registerCategoryRoutes } from './categories.js';
import { registerDevRoutes } from './dev.js';
import { registerDisputeRoutes } from './disputes.js';
import { registerNotificationRoutes } from './notifications.js';
import { registerExchangeRoutes } from './exchanges.js';
import { registerHealthRoutes } from './health.js';
import { registerListingRoutes } from './listings.js';
import { registerManagerRoutes } from './manager.js';
import { registerMeRoutes } from './me.js';
import { registerReportRoutes } from './reports.js';
import { registerResidentRoutes } from './residents.js';

/**
 * Registers every route, and is the one place that decides which sets exist in which mode.
 *
 * No path prefix plugin: each route declares its full path. A prefix would mean the path in the code
 * differs from the path being served, and the route registry — which the isolation suite is generated
 * from — would have to reconstruct it. Slightly more typing here buys a registry that cannot be wrong.
 */
export function registerRoutes(app: FastifyInstance, context: RouteContext): void {
  registerHealthRoutes(app, context);
  registerMeRoutes(app, context);
  registerResidentRoutes(app, context);
  registerCategoryRoutes(app, context);
  registerListingRoutes(app, context);
  registerExchangeRoutes(app, context);
  registerManagerRoutes(app, context);
  registerBlockWindowRoutes(app, context);
  registerDisputeRoutes(app, context);
  registerNotificationRoutes(app, context);
  registerReportRoutes(app, context);

  if (context.config.authMode === 'mock') {
    registerDevRoutes(app, context);
  }
}
