import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { DevIdentity } from '@/api';

/**
 * Who the app is acting as (RFC §6).
 *
 * There is no login: the host platform would hand Trocas an already-validated person. In development
 * the API's mock mode lets the app pick one of the seeded people, and this context holds the pick for
 * as long as the app is open. It is deliberately not persisted — a stored identity would be one more
 * thing to forget to remove before a real platform is plugged in.
 */
interface SessionState {
  readonly identity: DevIdentity | null;
  readonly select: (identity: DevIdentity) => void;
  /** Back to the picker. Drops everything cached for the previous person. */
  readonly clear: () => void;
}

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { readonly children: ReactNode }) {
  const queryClient = useQueryClient();
  const [identity, setIdentity] = useState<DevIdentity | null>(null);

  const select = useCallback((next: DevIdentity) => setIdentity(next), []);

  const clear = useCallback(() => {
    setIdentity(null);
    // Query keys carry the identity, so nothing could leak between people; clearing also frees the
    // memory and means the next person starts from a clean slate.
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo(() => ({ identity, select, clear }), [identity, select, clear]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (value === null) throw new Error('useSession must be used inside <SessionProvider>.');
  return value;
}

/**
 * The current identity, for screens that only render once there is one. The router's protected
 * routes guarantee it; the throw is for a programming error, not a state the person can reach.
 */
export function useIdentity(): DevIdentity {
  const { identity } = useSession();
  if (identity === null) throw new Error('useIdentity was called with nobody selected.');
  return identity;
}

/** A stable string for one identity, used inside query keys. */
export function identityKey(identity: DevIdentity): string {
  return `${identity.condominiumExternalId}:${identity.externalUserId}`;
}

/** Both at once, since every query needs the identity and its key together. */
export function useIdentityKey(): { identity: DevIdentity; who: string } {
  const identity = useIdentity();
  return { identity, who: identityKey(identity) };
}
