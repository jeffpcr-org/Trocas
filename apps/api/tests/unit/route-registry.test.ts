import { describe, expect, it } from 'vitest';
import { RouteRegistry, type RouteDescriptor } from '../../src/http/route-registry.js';

const descriptor = (overrides: Partial<RouteDescriptor> = {}): RouteDescriptor => ({
  method: 'GET',
  url: '/api/v1/things',
  scope: 'tenant-collection',
  summary: 'A collection',
  ...overrides,
});

describe('the route registry', () => {
  it('refuses a duplicate route', () => {
    const registry = new RouteRegistry();
    registry.add(descriptor());

    expect(() => registry.add(descriptor())).toThrow(/already registered/);
  });

  it('refuses a tenant-object route that declares no cross-tenant probe', () => {
    // Without a probe the isolation suite cannot test the route, and a route the suite cannot test is
    // a route that would pass by being invisible. Refusing it at registration is the point: the
    // failure happens when the route is written, not when it leaks.
    const registry = new RouteRegistry();

    expect(() =>
      registry.add(descriptor({ url: '/api/v1/things/:id', scope: 'tenant-object' })),
    ).toThrow(/declares no cross-tenant probe/);
  });

  it('refuses a tenant-action route that declares no cross-tenant probe', () => {
    const registry = new RouteRegistry();

    expect(() =>
      registry.add(
        descriptor({ method: 'POST', url: '/api/v1/things/:id/close', scope: 'tenant-action' }),
      ),
    ).toThrow(/declares no cross-tenant probe/);
  });

  it('treats a tenant-action route as one that needs a session', () => {
    const registry = new RouteRegistry();
    registry.add(
      descriptor({
        method: 'POST',
        url: '/api/v1/things/:id/close',
        scope: 'tenant-action',
        probe: 'listing',
      }),
    );

    expect(registry.requiringSession().map((route) => route.url)).toEqual([
      '/api/v1/things/:id/close',
    ]);
  });

  it('accepts a tenant-object route with a probe', () => {
    const registry = new RouteRegistry();

    expect(() =>
      registry.add(
        descriptor({ url: '/api/v1/things/:id', scope: 'tenant-object', probe: 'resident' }),
      ),
    ).not.toThrow();
  });

  it('counts every scope that needs a session, and only those', () => {
    const registry = new RouteRegistry();
    registry.add(descriptor({ url: '/health', scope: 'public', summary: 'Health' }));
    registry.add(descriptor({ url: '/api/v1/me', scope: 'own', summary: 'Me' }));
    registry.add(descriptor({ url: '/api/v1/categories', scope: 'session', summary: 'Taxonomy' }));
    registry.add(descriptor({ url: '/api/v1/residents', scope: 'tenant-collection' }));
    registry.add(
      descriptor({ url: '/api/v1/residents/:id', scope: 'tenant-object', probe: 'resident' }),
    );
    registry.add(descriptor({ url: '/api/v1/dev/seed-users', scope: 'mock-only', summary: 'Dev' }));

    expect(
      registry
        .requiringSession()
        .map((route) => route.url)
        .sort(),
    ).toEqual(['/api/v1/categories', '/api/v1/me', '/api/v1/residents', '/api/v1/residents/:id']);
  });
});
