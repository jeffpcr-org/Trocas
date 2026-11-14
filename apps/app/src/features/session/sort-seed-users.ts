import type { SeedUser } from '@trocas/contract';

/**
 * The four people the product is explained through (docs §3.1), in the order a demo uses them. Every
 * other seeded user is a filler neighbour and comes after.
 */
const PERSONAS = ['usr_clara', 'usr_joao', 'usr_bruno', 'usr_ana'] as const;

function rank(user: SeedUser): number {
  const index = PERSONAS.indexOf(user.externalUserId as (typeof PERSONAS)[number]);
  return index === -1 ? PERSONAS.length : index;
}

/**
 * Personas first, then everyone else by name. Within a persona, by condominium: the same person
 * exists in both and the two rows sit side by side, which is what makes the isolation demo easy.
 */
export function sortSeedUsers(users: readonly SeedUser[]): SeedUser[] {
  return [...users].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      a.condominiumName.localeCompare(b.condominiumName, 'pt-BR') ||
      a.displayName.localeCompare(b.displayName, 'pt-BR'),
  );
}
