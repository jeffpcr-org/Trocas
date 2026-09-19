import type { TaxonomyCategory } from '@trocas/contract';
import type { Database } from '../infra/database.js';

/**
 * The skill taxonomy (Q3, B1).
 *
 * No `SessionContext` parameter, and no `condominiumId` in the query — on purpose. A category is not
 * tenant data: "Reparos" means the same thing in both condominiums, and scoping it per tenant would
 * mean filtering a list that is identical for everyone while pretending otherwise.
 *
 * The route still requires a session, because there is no reason for this to be readable without
 * one.
 */
export async function listCategories(database: Database): Promise<TaxonomyCategory[]> {
  const categories = await database.category.findMany({
    select: {
      id: true,
      slug: true,
      name: true,
      sortOrder: true,
      skills: {
        select: { id: true, slug: true, name: true },
        orderBy: { name: 'asc' },
      },
    },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });

  return categories.map((category) => ({
    id: category.id,
    slug: category.slug,
    name: category.name,
    order: category.sortOrder,
    skills: category.skills.map((skill) => ({
      id: skill.id,
      slug: skill.slug,
      name: skill.name,
    })),
  }));
}
