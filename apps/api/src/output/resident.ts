import type { CurrentUser, OwnProfile, PublicResident, Role } from '@trocas/contract';
import { calculateReputation } from '../domain/reputation.js';

/**
 * The output layer (RFC §12).
 *
 * No database entity is ever serialised to a response. Every response is assembled by a function
 * here that **lists the fields that may leave**, and the difference between that and removing the
 * fields that may not is entirely about the future: add `cpf` to the model tomorrow and an allowlist
 * keeps it private, while `{ ...user, password: undefined }` publishes it the moment someone forgets
 * to update the deletion list. Somebody will forget.
 *
 * The input types below are hand-written rather than inferred from Prisma. That is deliberate too: a
 * query that fails to select a field becomes a compile error at the call site, instead of a
 * `undefined` quietly appearing in a response.
 */

export interface SkillRecord {
  note: string | null;
  skill: {
    id: string;
    slug: string;
    name: string;
    category: { id: string; slug: string; name: string };
  };
}

export interface ResidentRecord {
  id: string;
  displayName: string;
  active: boolean;
  unit: {
    code: string;
    location: { name: string };
  };
  profile: { bio: string | null; showsUnit: boolean } | null;
  skills: readonly SkillRecord[];
  reviewsReceived: readonly { score: number }[];
}

function toSkills(skills: readonly SkillRecord[]) {
  return skills.map((entry) => ({
    id: entry.skill.id,
    slug: entry.skill.slug,
    name: entry.skill.name,
    category: {
      id: entry.skill.category.id,
      slug: entry.skill.category.slug,
      name: entry.skill.category.name,
    },
    note: entry.note,
  }));
}

/**
 * A neighbour's public profile (RN22).
 *
 * Absent by decision: `fullName`, `email`, `condominiumId`, `externalUserId`, `role`, `unitId`. The
 * location name is present because a tower or a street is a social reference rather than an address.
 *
 * The unit appears only when the resident opted in. A missing profile row is treated as masked, not
 * as visible: when the state is unclear the safe reading is the private one.
 */
export function toPublicResident(
  record: ResidentRecord,
  completedExchanges: number,
): PublicResident {
  return {
    id: record.id,
    displayName: record.displayName,
    location: record.unit.location.name,
    unit: record.profile?.showsUnit === true ? record.unit.code : null,
    skills: toSkills(record.skills),
    reputation: calculateReputation(record.reviewsReceived.map((review) => review.score)),
    completedExchanges,
    active: record.active,
  };
}

export interface CurrentUserRecord {
  id: string;
  externalUserId: string;
  fullName: string;
  displayName: string;
  email: string;
  role: Role;
  condominium: { id: string; externalId: string; name: string; city: string; state: string };
  unit: {
    id: string;
    code: string;
    number: string;
    complement: string | null;
    location: { id: string; name: string; type: 'tower' | 'street' };
  };
  profile: { bio: string | null; showsUnit: boolean } | null;
}

/**
 * The caller's own session. Wider than the public view — it carries the full name and the e-mail,
 * which the person already knows — and still an allowlist rather than the row.
 */
export function toCurrentUser(record: CurrentUserRecord): CurrentUser {
  return {
    id: record.id,
    externalUserId: record.externalUserId,
    fullName: record.fullName,
    displayName: record.displayName,
    email: record.email,
    role: record.role,
    condominium: {
      id: record.condominium.id,
      externalId: record.condominium.externalId,
      name: record.condominium.name,
      city: record.condominium.city,
      state: record.condominium.state,
    },
    unit: {
      id: record.unit.id,
      code: record.unit.code,
      number: record.unit.number,
      complement: record.unit.complement,
      location: {
        id: record.unit.location.id,
        name: record.unit.location.name,
        type: record.unit.location.type,
      },
    },
    profile: {
      bio: record.profile?.bio ?? null,
      showsUnit: record.profile?.showsUnit ?? false,
    },
  };
}

export interface OwnProfileRecord {
  displayName: string;
  unit: { code: string };
  profile: { bio: string | null; showsUnit: boolean } | null;
  skills: readonly SkillRecord[];
}

/**
 * The resident's own profile, as the edit screen needs it.
 *
 * `unitAsSeenByNeighbours` exists so the person can see the consequence of the switch they are
 * holding: it is null while the unit is masked, and shows the code once it is not. Transparency in
 * the LGPD sense is not a privacy notice — it is the person seeing their own public profile exactly
 * as a neighbour sees it.
 */
export function toOwnProfile(record: OwnProfileRecord): OwnProfile {
  const showsUnit = record.profile?.showsUnit ?? false;

  return {
    displayName: record.displayName,
    bio: record.profile?.bio ?? null,
    showsUnit,
    unitAsSeenByNeighbours: showsUnit ? record.unit.code : null,
    skills: toSkills(record.skills),
  };
}
