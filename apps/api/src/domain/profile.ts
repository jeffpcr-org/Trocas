import type { CurrentUser, OwnProfile, SessionContext, UpdateProfileBody } from '@trocas/contract';
import type { Database } from '../infra/database.js';
import { errors } from '../infra/errors.js';
import { toCurrentUser, toOwnProfile } from '../output/resident.js';

/**
 * The caller's own identity and profile (T-A02).
 *
 * Every query is keyed on `{ id: session.userId, condominiumId: session.condominiumId }`. The
 * condominium looks redundant next to a primary key, and it is kept anyway: it costs nothing, and it
 * means that even if a session were ever produced with a mismatched pair, the query returns nothing
 * rather than the wrong person's row.
 */

const ownProfileSelect = {
  displayName: true,
  unit: { select: { code: true } },
  profile: { select: { bio: true, showsUnit: true } },
  skills: {
    select: {
      note: true,
      skill: {
        select: {
          id: true,
          slug: true,
          name: true,
          category: { select: { id: true, slug: true, name: true } },
        },
      },
    },
    orderBy: { skill: { name: 'asc' } },
  },
} as const;

export async function getCurrentUser(
  database: Database,
  session: SessionContext,
): Promise<CurrentUser> {
  const row = await database.user.findFirst({
    where: { id: session.userId, condominiumId: session.condominiumId },
    select: {
      id: true,
      externalUserId: true,
      fullName: true,
      displayName: true,
      email: true,
      role: true,
      condominium: {
        select: { id: true, externalId: true, name: true, city: true, state: true },
      },
      unit: {
        select: {
          id: true,
          code: true,
          number: true,
          complement: true,
          location: { select: { id: true, name: true, type: true } },
        },
      },
      profile: { select: { bio: true, showsUnit: true } },
    },
  });

  // The session resolved a moment ago, so this is a user that was deactivated in between. Treating
  // it as "not found" rather than as an internal error is the honest answer.
  if (row === null) throw errors.notFound();

  return toCurrentUser(row);
}

export async function getOwnProfile(
  database: Database,
  session: SessionContext,
): Promise<OwnProfile> {
  const row = await database.user.findFirst({
    where: { id: session.userId, condominiumId: session.condominiumId },
    select: ownProfileSelect,
  });

  if (row === null) throw errors.notFound();
  return toOwnProfile(row);
}

/**
 * Updates the caller's own profile.
 *
 * Runs in a transaction because it touches two aggregates — the user row and the skill list — and a
 * partial application would leave a profile that claims skills it no longer has.
 *
 * RN03: an inactive resident cannot edit. The check is inside the transaction's first query rather
 * than a separate read beforehand, so it cannot be true when read and false when written.
 */
export async function updateOwnProfile(
  database: Database,
  session: SessionContext,
  patch: UpdateProfileBody,
): Promise<OwnProfile> {
  // Skills are validated against the taxonomy before anything is written. An unknown id is the
  // caller's mistake, and answering 422 is more useful than a foreign-key violation surfacing as a
  // 500 — and than a partially applied update.
  if (patch.skills !== undefined && patch.skills.length > 0) {
    const requested = patch.skills.map((entry) => entry.skillId);
    const unique = new Set(requested);
    if (unique.size !== requested.length) {
      throw errors.ruleViolation('The same skill was sent more than once.');
    }

    const found = await database.skill.count({ where: { id: { in: [...unique] } } });
    if (found !== unique.size) {
      throw errors.ruleViolation('One or more skills are not part of the taxonomy.');
    }
  }

  await database.$transaction(async (tx) => {
    const current = await tx.user.findFirst({
      where: { id: session.userId, condominiumId: session.condominiumId },
      select: { id: true, active: true },
    });

    if (current === null) throw errors.notFound();
    if (!current.active) {
      throw errors.ruleViolation('An inactive resident cannot change their profile (RN03).');
    }

    if (patch.displayName !== undefined) {
      await tx.user.update({
        where: { id: current.id },
        data: { displayName: patch.displayName },
      });
    }

    if (patch.bio !== undefined || patch.showsUnit !== undefined) {
      await tx.residentProfile.upsert({
        where: { userId: current.id },
        create: {
          userId: current.id,
          condominiumId: session.condominiumId,
          bio: patch.bio ?? null,
          showsUnit: patch.showsUnit ?? false,
        },
        update: {
          ...(patch.bio === undefined ? {} : { bio: patch.bio }),
          ...(patch.showsUnit === undefined ? {} : { showsUnit: patch.showsUnit }),
        },
      });
    }

    if (patch.skills !== undefined) {
      // The list is replaced, not merged: the client sends the complete set, which keeps the
      // semantics of "this is what I can do" obvious and needs no delete endpoint.
      await tx.userSkill.deleteMany({ where: { userId: current.id } });

      if (patch.skills.length > 0) {
        await tx.userSkill.createMany({
          data: patch.skills.map((entry) => ({
            condominiumId: session.condominiumId,
            userId: current.id,
            skillId: entry.skillId,
            note: entry.note ?? null,
          })),
        });
      }
    }
  });

  return getOwnProfile(database, session);
}
