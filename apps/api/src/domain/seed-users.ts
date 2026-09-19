import type { SeedUser } from '@trocas/contract';
import type { Database } from '../infra/database.js';

/**
 * The identities a developer may assume, for the seed-user selector (A2, T-A01).
 *
 * This enumerates every account in the system, which is exactly the kind of endpoint that must not
 * exist outside development. It is not protected by a role check or a feature flag: the route is
 * simply not registered unless the identity mode is `mock` (see `src/routes/dev.ts`), so in any other
 * mode there is no handler to reach and nothing for a future change to accidentally expose.
 *
 * Both condominiums are listed together, and the condominium name is included, because telling the
 * two Claras apart is the entire reason the selector needs to exist.
 */
export async function listSeedUsers(database: Database): Promise<SeedUser[]> {
  const users = await database.user.findMany({
    where: { active: true },
    select: {
      externalUserId: true,
      displayName: true,
      role: true,
      unit: { select: { code: true } },
      condominium: { select: { externalId: true, name: true } },
    },
    orderBy: [{ condominium: { name: 'asc' } }, { role: 'asc' }, { displayName: 'asc' }],
  });

  return users.map((user) => ({
    externalUserId: user.externalUserId,
    condominiumExternalId: user.condominium.externalId,
    condominiumName: user.condominium.name,
    displayName: user.displayName,
    role: user.role,
    unitCode: user.unit.code,
  }));
}
