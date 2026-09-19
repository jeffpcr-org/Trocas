import { randomUUID } from 'node:crypto';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { DEV_CONDOMINIUM_HEADER, DEV_USER_HEADER } from '@trocas/contract';
import Fastify, { LogController, type FastifyInstance } from 'fastify';
import { assertAuthModeIsSafe } from './bootstrap/auth-mode.js';
import type { AppConfig } from './bootstrap/env.js';
import { sessionForLogging, type RouteContext } from './http/context.js';
import { RouteRegistry } from './http/route-registry.js';
import { createDatabase, type Database } from './infra/database.js';
import { AppError, errors } from './infra/errors.js';
import { createLoggerOptions } from './infra/logger.js';
import { registerRoutes } from './routes/index.js';
import { createSessionProvider } from './session/provider.js';

export interface BuildServerOptions {
  readonly config: AppConfig;
  /** Injected by the test suite so a suite can point at the test database. */
  readonly database?: Database;
}

/** A route as Fastify itself knows it, which is not necessarily what the registry was told. */
export interface RegisteredRoute {
  readonly method: string;
  readonly url: string;
}

export interface BuiltServer {
  readonly app: FastifyInstance;
  readonly registry: RouteRegistry;
  readonly database: Database;
  /**
   * Every route Fastify ended up with. A test compares this against the registry, which is what stops
   * someone adding `app.get(...)` directly and silently leaving the cross-tenant suite behind — the
   * registry is only truthful if nothing can bypass it.
   */
  readonly registeredRoutes: readonly RegisteredRoute[];
}

export async function buildServer(options: BuildServerOptions): Promise<BuiltServer> {
  const { config } = options;

  // Before anything else, and before a port is opened. An identity mode that must not run here stops
  // the process now rather than serving one request in that state.
  assertAuthModeIsSafe(config);

  const database = options.database ?? createDatabase(config.database);
  const registry = new RouteRegistry();
  const sessionProvider = createSessionProvider(config, database);

  const app = Fastify({
    logger: createLoggerOptions(config),
    // A fresh correlation id per request, from a cryptographic generator so ids cannot be guessed
    // and used to probe for another request's log line.
    genReqId: () => randomUUID(),
    // Fastify's own request logging would print the URL and the headers. We log one structured line
    // per response instead, carrying only the fields we chose.
    logController: new LogController({ disableRequestLogging: true }),
    // Nothing this API accepts is large. A cap turns "send a 2 GB body" from an outage into a 413.
    bodyLimit: 64 * 1024,
    // No proxy in front of it locally, so `X-Forwarded-For` is not to be believed: trusting it would
    // let any caller choose their own rate-limit bucket.
    trustProxy: false,
  });

  await app.register(helmet, {
    // This API serves JSON and nothing else: no scripts, no frames, no images.
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'same-site' },
  });

  await app.register(cors, {
    // An empty list means "no cross-origin browser access", not "any origin". The env module already
    // refuses to boot with an empty list in production.
    origin: config.corsAllowedOrigins.length > 0 ? [...config.corsAllowedOrigins] : false,
    credentials: false,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: [
      'content-type',
      // The identity headers are only accepted, and only advertised, while the mock is in use.
      ...(config.authMode === 'mock' ? [DEV_USER_HEADER, DEV_CONDOMINIUM_HEADER] : []),
    ],
    maxAge: 600,
  });

  await app.register(rateLimit, {
    max: config.rateLimit.max,
    timeWindow: config.rateLimit.window,
    // Keyed by address, not by the identity header. Keying on something the caller chooses freely
    // would let them reset their own budget by changing one character.
    keyGenerator: (request) => request.ip,
    errorResponseBuilder: (request) => errors.rateLimited().toResponse(request.id),
  });

  // Every response carries the id that its log line carries, so a report of "it failed at 14:32" is
  // answerable.
  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('x-request-id', request.id);
    return payload;
  });

  // One line per response. Identifiers and outcomes only: the event, never the content it carried.
  app.addHook('onResponse', async (request, reply) => {
    const session = sessionForLogging(request);
    request.log.info(
      {
        requestId: request.id,
        method: request.method,
        // Path without the query string, which can carry values that have no business in a log.
        path: request.url.split('?')[0],
        status: reply.statusCode,
        durationMs: Math.round(reply.elapsedTime),
        userId: session?.userId,
        condominiumId: session?.condominiumId,
      },
      'request',
    );
  });

  app.setNotFoundHandler((request, reply) =>
    reply.code(404).send(errors.notFound().toResponse(request.id)),
  );

  /**
   * The single exit for every error.
   *
   * An `AppError` is something we decided the caller may see. Anything else is a bug, and the caller
   * gets `internal_error` while the cause — with its stack — goes to the log under the same request
   * id. The asymmetry is the point: a message reaches a client only because somebody chose to send
   * it, never because an exception happened to have readable text in it.
   */
  app.setErrorHandler((error, request, reply) => {
    const appError = toAppError(error);

    if (appError !== undefined) {
      request.log.warn(
        { requestId: request.id, code: appError.code, status: appError.statusCode },
        'request rejected',
      );
      return reply.code(appError.statusCode).send(appError.toResponse(request.id));
    }

    request.log.error({ requestId: request.id, err: error }, 'unhandled error');
    const internal = errors.internal();
    return reply.code(internal.statusCode).send(internal.toResponse(request.id));
  });

  // Recorded before the routes are registered, so it captures all of them.
  const registeredRoutes: RegisteredRoute[] = [];
  app.addHook('onRoute', (route) => {
    const methods = Array.isArray(route.method) ? route.method : [route.method];
    for (const method of methods) {
      // Fastify derives HEAD from GET, and the CORS plugin adds the preflight OPTIONS. Neither is a
      // route anybody wrote.
      if (method === 'HEAD' || method === 'OPTIONS') continue;
      registeredRoutes.push({ method, url: route.url });
    }
  });

  const context: RouteContext = { config, database, sessionProvider, registry };
  registerRoutes(app, context);

  await app.ready();

  return { app, registry, database, registeredRoutes };
}

/**
 * Maps what Fastify itself throws onto our error vocabulary.
 *
 * Only statuses we recognise are translated. Everything else falls through to `internal_error` — the
 * default is to say nothing, not to forward whatever text the error happened to carry.
 */
function toAppError(error: unknown): AppError | undefined {
  if (error instanceof AppError) return error;

  const status = (error as { statusCode?: unknown }).statusCode;
  if (typeof status !== 'number') return undefined;

  switch (status) {
    case 400:
      return new AppError('validation_failed', 'The request could not be parsed.');
    case 404:
      return errors.notFound();
    case 413:
      return new AppError('validation_failed', 'The request body is too large.');
    case 415:
      return new AppError('validation_failed', 'Unsupported content type. Send application/json.');
    case 429:
      return errors.rateLimited();
    default:
      return undefined;
  }
}
