import type { Role, SessionContext } from '@trocas/contract';
import type { FastifyRequest } from 'fastify';
import type { AppConfig } from '../bootstrap/env.js';
import type { Database } from '../infra/database.js';
import { errors } from '../infra/errors.js';
import type { SessionProvider } from '../session/provider.js';
import type { RouteRegistry } from './route-registry.js';

/** Everything a route handler is allowed to reach. Passed explicitly rather than decorated onto the
 * Fastify instance, so a handler's dependencies are visible in its signature and a test can supply
 * them without building a server. */
export interface RouteContext {
  readonly config: AppConfig;
  readonly database: Database;
  readonly sessionProvider: SessionProvider;
  readonly registry: RouteRegistry;
}

/**
 * Resolved sessions, keyed by request.
 *
 * A WeakMap rather than a property on the request: nothing can read a session by guessing a field
 * name, and the entry disappears with the request instead of living as long as the process.
 */
const resolvedSessions = new WeakMap<FastifyRequest, SessionContext>();

/**
 * Resolves the caller's session, or throws. Called by the handler itself, not by a global hook.
 *
 * A global `preHandler` that resolved the session for every route would also resolve it for
 * `/health`, and would make "this route needs a session" a property of configuration somewhere else
 * rather than of the handler in front of you. Here the first line of a protected handler is the
 * requirement.
 */
export async function requireSession(
  context: RouteContext,
  request: FastifyRequest,
): Promise<SessionContext> {
  const cached = resolvedSessions.get(request);
  if (cached !== undefined) return cached;

  const session = await context.sessionProvider.resolve(request);
  resolvedSessions.set(request, session);
  return session;
}

/** For the access log. Returns undefined when the request never resolved a session. */
export function sessionForLogging(request: FastifyRequest): SessionContext | undefined {
  return resolvedSessions.get(request);
}

/**
 * Role check (the second of the three questions in RFC §8.1: tenant, role, relationship).
 *
 * A role alone is never enough for anything involving a specific object — being a resident does not
 * make you a participant in *this* exchange — so this is only ever one part of an authorisation, and
 * the relationship check belongs in the query that fetches the object.
 */
export function requireRole(session: SessionContext, role: Role): void {
  if (session.role !== role) throw errors.forbiddenRole();
}
