import { DEV_CONDOMINIUM_HEADER, DEV_USER_HEADER, externalIdSchema } from '@trocas/contract';
import type { AuthMode, SessionContext } from '@trocas/contract';
import type { FastifyRequest } from 'fastify';
import { errors } from '../infra/errors.js';
import type { Database } from '../infra/database.js';
import type { SessionProvider } from './provider.js';

/**
 * Resolves the session from request headers, for development only.
 *
 * Two headers are required rather than one, and that is the whole lesson of the mock data. Both seed
 * CSVs reuse the same `usuario_id`: `usr_clara` is a resident of the towers *and* of the streets. A
 * single header therefore identifies two different people, and the tempting resolution — take the
 * first match — would hand the caller whichever tenant happened to be seeded first. This provider
 * answers `session_ambiguous` instead of guessing, because guessing here is a cross-tenant leak that
 * every test would pass.
 *
 * What it never does: take `condominiumId` or `role` from the client. The condominium header selects
 * *which seeded user* to look up; the tenant and the role are then read from the database row. A
 * caller can choose who to be, but not what that person is allowed to reach.
 */
export class MockSessionProvider implements SessionProvider {
  readonly mode: AuthMode = 'mock';

  constructor(private readonly database: Database) {}

  async resolve(request: FastifyRequest): Promise<SessionContext> {
    const rawUser = singleHeader(request, DEV_USER_HEADER);
    if (rawUser === undefined) throw errors.sessionMissing();

    const user = externalIdSchema.safeParse(rawUser);
    if (!user.success) throw errors.sessionInvalid();

    const rawCondominium = singleHeader(request, DEV_CONDOMINIUM_HEADER);
    let condominiumExternalId: string | undefined;
    if (rawCondominium !== undefined) {
      const parsed = externalIdSchema.safeParse(rawCondominium);
      if (!parsed.success) throw errors.sessionInvalid();
      condominiumExternalId = parsed.data;
    }

    // The header value is a parameter of a prepared statement, never part of the statement. Checked
    // against what is actually seeded and active — not against a list in code, which would drift.
    const matches = await this.database.user.findMany({
      where: {
        externalUserId: user.data,
        active: true,
        ...(condominiumExternalId === undefined
          ? {}
          : { condominium: { externalId: condominiumExternalId } }),
      },
      select: { id: true, condominiumId: true, role: true },
      // Two is enough to tell "one match" from "more than one" without reading 120 rows.
      take: 2,
    });

    const [match] = matches;
    if (match === undefined) throw errors.sessionInvalid();
    if (matches.length > 1) throw errors.sessionAmbiguous();

    return {
      userId: match.id,
      condominiumId: match.condominiumId,
      role: match.role,
    };
  }
}

/**
 * A header sent twice arrives as an array. That is refused outright rather than resolved to the
 * first or the last value: the two ends of a proxy chain can disagree about which one counts, and an
 * identity that depends on who is asking is not an identity.
 */
function singleHeader(request: FastifyRequest, name: string): string | undefined {
  const value = request.headers[name];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw errors.sessionInvalid();
  return value;
}
