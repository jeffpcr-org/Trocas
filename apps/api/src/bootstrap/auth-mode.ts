import type { AppConfig } from './env.js';

/**
 * The containment around the mocked identity (RFC §6.3).
 *
 * The seed-user header lets any caller become any user. That is correct for development and for the
 * sprint review, and there is no configuration in which it belongs anywhere else. This guard is the
 * one thing standing between those two facts, so it has four deliberate properties:
 *
 *  1. It fails at startup, not on a request — the error appears on the first `npm start`, not
 *     quietly in a route months later.
 *  2. There is no implicit default. A missing mode is refused by the schema in `env.ts`, so an
 *     absent variable cannot become "mock, for convenience".
 *  3. The message explains the risk, so whoever meets it in January understands why it exists
 *     instead of looking for the flag that turns it off.
 *  4. It is covered by tests, which is part of the Definition of Done for A2.
 */
export function assertAuthModeIsSafe(config: Pick<AppConfig, 'authMode' | 'nodeEnv'>): void {
  if (config.authMode === 'mock' && config.nodeEnv === 'production') {
    throw new Error(
      [
        'Refusing to start: TROCAS_AUTH_MODE=mock with NODE_ENV=production.',
        '',
        'In mock mode the session is taken from a request header, so any caller can act as any',
        'resident or as the building manager of any condominium. There is no deployment in which',
        'that is acceptable.',
        '',
        'If you are deploying, you need the platform integration (TROCAS_AUTH_MODE=platform), which',
        'this project does not implement. If you are developing, set NODE_ENV=development.',
      ].join('\n'),
    );
  }

  if (config.authMode === 'platform') {
    throw new Error(
      [
        'Refusing to start: TROCAS_AUTH_MODE=platform is not implemented.',
        '',
        'The platform session provider exists as a contract only (see src/session/platform-provider.ts).',
        'It is the seam where the host platform’s token would be verified, and it is intentionally',
        'left unimplemented rather than stubbed: a stub that returns a session would be a provider',
        'that authenticates nobody while looking like it works.',
        '',
        'Until the host platform exists, the API runs in mock mode, in development only.',
      ].join('\n'),
    );
  }
}
