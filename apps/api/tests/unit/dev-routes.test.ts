import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import type { AppConfig } from '../../src/bootstrap/env.js';
import { RouteRegistry } from '../../src/http/route-registry.js';
import type { Database } from '../../src/infra/database.js';
import { registerDevRoutes } from '../../src/routes/dev.js';
import { registerRoutes } from '../../src/routes/index.js';
import { MockSessionProvider } from '../../src/session/mock-provider.js';

/**
 * The seed-user route enumerates every identity a caller may assume. It is not guarded — it is
 * *absent* outside mock mode, which is a stronger claim and therefore worth proving.
 *
 * No database is touched here: registering a route does not query anything, so this stays a unit test
 * that a colleague can run before PostgreSQL exists.
 */
const noDatabase = {} as unknown as Database;

function config(authMode: AppConfig['authMode']): AppConfig {
  return {
    nodeEnv: 'test',
    port: 3333,
    host: '127.0.0.1',
    authMode,
    corsAllowedOrigins: [],
    logLevel: 'fatal',
    rateLimit: { max: 100, window: '1 minute' },
    database: {
      host: 'localhost',
      port: 5433,
      user: 'unused',
      password: 'unused-in-this-test',
      database: 'unused',
      testDatabase: undefined,
    },
  };
}

function registerWith(authMode: AppConfig['authMode']): RouteRegistry {
  const app = Fastify({ logger: false });
  const registry = new RouteRegistry();

  registerRoutes(app, {
    config: config(authMode),
    database: noDatabase,
    sessionProvider: new MockSessionProvider(noDatabase),
    registry,
  });

  return registry;
}

describe('development routes', () => {
  it('are registered in mock mode', () => {
    const registry = registerWith('mock');

    expect(registry.all().map((route) => route.url)).toContain('/api/v1/dev/seed-users');
  });

  it('do not exist in any other mode', () => {
    const registry = registerWith('platform');

    expect(registry.withScope('mock-only')).toEqual([]);
    expect(registry.all().map((route) => route.url)).not.toContain('/api/v1/dev/seed-users');
  });

  it('refuse to be registered directly outside mock mode', () => {
    // Belt and braces: if a future refactor calls this without checking the mode, it fails loudly
    // instead of quietly publishing every account in the system.
    const app = Fastify({ logger: false });

    expect(() =>
      registerDevRoutes(app, {
        config: config('platform'),
        database: noDatabase,
        sessionProvider: new MockSessionProvider(noDatabase),
        registry: new RouteRegistry(),
      }),
    ).toThrow(/must never be registered/);
  });

  it('leaves the rest of the surface unchanged between modes', () => {
    const inMock = registerWith('mock')
      .all()
      .filter((route) => route.scope !== 'mock-only')
      .map((route) => `${route.method} ${route.url}`)
      .sort();

    const inPlatform = registerWith('platform')
      .all()
      .map((route) => `${route.method} ${route.url}`)
      .sort();

    expect(inPlatform).toEqual(inMock);
  });
});
