import type { AuthMode, SessionContext } from '@trocas/contract';
import type { FastifyRequest } from 'fastify';
import type { AppConfig } from '../bootstrap/env.js';
import type { Database } from '../infra/database.js';
import { MockSessionProvider } from './mock-provider.js';
import { PlatformSessionProvider } from './platform-provider.js';

/**
 * The identity port (RFC §6.2, O3).
 *
 * One interface, one implementation per environment. This is the seam that lets the mocked identity
 * be replaced by the real platform integration without touching a single business rule — and the way
 * that promise is kept is that **nothing else in the codebase reads an identity header**. If a second
 * place ever does, this seam stops being a seam and the containment in `auth-mode.ts` stops meaning
 * anything.
 *
 * `resolve` throws rather than returning null. An unresolvable identity is not an anonymous session
 * to be handled later; it is the end of the request.
 */
export interface SessionProvider {
  readonly mode: AuthMode;
  resolve(request: FastifyRequest): Promise<SessionContext>;
}

export function createSessionProvider(
  config: Pick<AppConfig, 'authMode'>,
  database: Database,
): SessionProvider {
  switch (config.authMode) {
    case 'mock':
      return new MockSessionProvider(database);
    case 'platform':
      // Unreachable: assertAuthModeIsSafe refuses this mode before the server is built. Present so
      // the switch is exhaustive and so the seam is visible in the code rather than only in the RFC.
      return new PlatformSessionProvider();
  }
}
