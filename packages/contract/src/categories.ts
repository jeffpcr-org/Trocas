import { z } from 'zod';
import { idSchema, slugSchema } from './common.js';

/**
 * The skill taxonomy (RFC Q3): a closed list of categories and skills, plus a free-text note per
 * skill on a resident's profile.
 *
 * A closed taxonomy is what makes filtering by category (F03) work in Sprint 2. Free text alone
 * would have meant "Marcenaria", "marcenaria" and "trabalho com madeira" are three different
 * skills, and discovering that after the board is built costs a migration.
 *
 * The taxonomy is global, not per condominium: a category has no tenant, so it carries no
 * `condominiumId` and appears the same to everyone.
 */
export const taxonomySkillSchema = z.strictObject({
  id: idSchema,
  slug: slugSchema,
  name: z.string(),
});

export const taxonomyCategorySchema = z.strictObject({
  id: idSchema,
  slug: slugSchema,
  name: z.string(),
  order: z.number().int(),
  skills: z.array(taxonomySkillSchema),
});

export const categoriesResponseSchema = z.array(taxonomyCategorySchema);

export type TaxonomyCategory = z.infer<typeof taxonomyCategorySchema>;
export type TaxonomySkill = z.infer<typeof taxonomySkillSchema>;
