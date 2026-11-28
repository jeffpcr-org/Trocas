import type { Role } from '@trocas/contract';
import type { FastifyInstance, RouteHandlerMethod, RouteShorthandOptions } from 'fastify';

/**
 * What kind of access a route performs, and therefore what the isolation suite must prove about it.
 *
 * This is the mechanism that makes RFC §15 real. The cross-tenant test suite is generated from this
 * registry rather than written by hand, so **a new route joins the suite by existing** — and fails
 * until somebody filters it by tenant. The difference matters: a hand-written suite tests the routes
 * we remembered, and the route that leaks will be the one nobody remembered.
 */
export type RouteScope =
  /** No session at all. `GET /health` and nothing else. */
  | 'public'
  /** Session required; the data is global and has no tenant (the skill taxonomy). */
  | 'session'
  /** Session required; acts only on the caller's own row. */
  | 'own'
  /** Returns a collection that must contain rows from the session's condominium only. */
  | 'tenant-collection'
  /** Fetches one object by id; must answer 404 for an id belonging to another condominium. */
  | 'tenant-object'
  /**
   * Changes one object by id (accept, cancel, close, send a message…); must answer 404 for an id
   * belonging to another condominium. Separate from `tenant-object` because the isolation suite cannot
   * "GET it and expect 200" — it needs a valid body to get past validation, supplied as `samplePayload`.
   */
  | 'tenant-action'
  /** A development tool that is only registered when the identity mode is `mock`. */
  | 'mock-only';

/**
 * How the isolation suite obtains an identifier from the *other* condominium for a
 * `tenant-object` route. Every such route needs one, or the suite cannot probe it.
 */
export const CROSS_TENANT_PROBES = [
  'resident',
  'listing',
  'exchange',
  'notice',
  'blockWindow',
  'dispute',
  'notification',
] as const;

export type CrossTenantProbe = (typeof CROSS_TENANT_PROBES)[number];

export interface RouteDescriptor {
  readonly method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  /** The Fastify path, including any `:id` placeholder. */
  readonly url: string;
  readonly scope: RouteScope;
  readonly probe?: CrossTenantProbe;
  /**
   * The role the route requires, when it requires one. The isolation suite then acts as that role in
   * every case it generates, and adds one more: a caller of any *other* role must be answered `403`.
   * Absent means any role may call it.
   */
  readonly role?: Role;
  /**
   * A body that passes validation, for `tenant-action` routes. The suite sends it with an id from the
   * other condominium: if validation ran first and failed, the test would see `400` and prove nothing
   * about isolation.
   */
  readonly samplePayload?: unknown;
  /** One line, for the failure message when a route is missing from the registry. */
  readonly summary: string;
}

export class RouteRegistry {
  #routes: RouteDescriptor[] = [];

  add(descriptor: RouteDescriptor): void {
    const duplicate = this.#routes.find(
      (route) => route.method === descriptor.method && route.url === descriptor.url,
    );
    if (duplicate) {
      throw new Error(`Route already registered: ${descriptor.method} ${descriptor.url}`);
    }

    if (
      (descriptor.scope === 'tenant-object' || descriptor.scope === 'tenant-action') &&
      !descriptor.probe
    ) {
      throw new Error(
        `${descriptor.method} ${descriptor.url} is a ${descriptor.scope} route but declares no cross-tenant probe. ` +
          'Without one the isolation suite cannot test it, so the route is refused.',
      );
    }

    this.#routes.push(descriptor);
  }

  all(): readonly RouteDescriptor[] {
    return this.#routes;
  }

  withScope(...scopes: readonly RouteScope[]): readonly RouteDescriptor[] {
    return this.#routes.filter((route) => scopes.includes(route.scope));
  }

  /** Routes that must answer 401 when no identity is presented. */
  requiringSession(): readonly RouteDescriptor[] {
    return this.withScope('session', 'own', 'tenant-collection', 'tenant-object', 'tenant-action');
  }
}

/**
 * The only sanctioned way to add a route. It records the descriptor and then registers the handler,
 * so the registry cannot fall out of step with the router.
 *
 * A test compares the registry against the routes Fastify actually knows about, which is what stops
 * someone reaching for `app.get(...)` directly and quietly leaving the isolation suite behind.
 */
export function defineRoute(
  app: FastifyInstance,
  registry: RouteRegistry,
  descriptor: RouteDescriptor,
  options: RouteShorthandOptions & { handler: RouteHandlerMethod },
): void {
  registry.add(descriptor);
  app.route({ method: descriptor.method, url: descriptor.url, ...options });
}
