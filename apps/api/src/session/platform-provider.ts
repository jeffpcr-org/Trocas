import type { AuthMode, SessionContext } from '@trocas/contract';
import type { SessionProvider } from './provider.js';

/**
 * Where the host platform's session would be verified.
 *
 * It is unimplemented on purpose, and it throws rather than returning anything. A stub that returned
 * a session would be an authentication layer that authenticates nobody while looking like it works —
 * and it would look like it works in every test, every demo and every code review.
 *
 * Its value today is as evidence for O3: the entire platform integration is this one class. Nothing
 * in `src/domain` knows where identity comes from, so replacing the mock does not reach a business
 * rule. When the host platform exists, the work is to verify its token here and map the claims onto
 * `SessionContext` — and `condominiumId` and `role` must come from the platform's own record of the
 * user, never from anything the caller sent.
 *
 * `assertAuthModeIsSafe` refuses to boot in `platform` mode, so this class is never reached at
 * runtime.
 */
export class PlatformSessionProvider implements SessionProvider {
  readonly mode: AuthMode = 'platform';

  resolve(): Promise<SessionContext> {
    return Promise.reject(
      new Error(
        'PlatformSessionProvider is not implemented. The API refuses to boot in platform mode; see src/bootstrap/auth-mode.ts.',
      ),
    );
  }
}
