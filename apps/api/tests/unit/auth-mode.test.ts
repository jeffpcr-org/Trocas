import { describe, expect, it } from 'vitest';
import { assertAuthModeIsSafe } from '../../src/bootstrap/auth-mode.js';

/**
 * The guard from RFC §6.3. Part of the Definition of Done for A2, because a containment nobody tests
 * is a containment nobody has.
 */
describe('the identity-mode guard', () => {
  it('refuses to start with the mock in production', () => {
    expect(() => assertAuthModeIsSafe({ authMode: 'mock', nodeEnv: 'production' })).toThrow(
      /TROCAS_AUTH_MODE=mock with NODE_ENV=production/,
    );
  });

  it('explains the risk rather than just naming the variable', () => {
    // Whoever meets this error in January should understand why it exists instead of looking for the
    // flag that turns it off.
    expect(() => assertAuthModeIsSafe({ authMode: 'mock', nodeEnv: 'production' })).toThrow(
      /any caller can act as any/,
    );
  });

  it('refuses the platform mode, which is not implemented', () => {
    // Failing closed. A provider that returned a session would authenticate nobody while looking like
    // it works — in every test, every demo and every review.
    expect(() => assertAuthModeIsSafe({ authMode: 'platform', nodeEnv: 'production' })).toThrow(
      /not implemented/,
    );
    expect(() => assertAuthModeIsSafe({ authMode: 'platform', nodeEnv: 'development' })).toThrow(
      /not implemented/,
    );
  });

  it('allows the mock in development and in tests', () => {
    expect(() => assertAuthModeIsSafe({ authMode: 'mock', nodeEnv: 'development' })).not.toThrow();
    expect(() => assertAuthModeIsSafe({ authMode: 'mock', nodeEnv: 'test' })).not.toThrow();
  });
});
