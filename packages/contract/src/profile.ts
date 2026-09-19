import { z } from 'zod';
import { boundedTextSchema, idSchema } from './common.js';
import { residentSkillSchema } from './residents.js';

/**
 * `PATCH /api/v1/me/profile` — the only write in Sprint 1.
 *
 * `strictObject` rejects unknown keys rather than stripping them. Stripping is the friendlier
 * default and the wrong one here: a client that sends `role` or `condominiumId` has a bug, or is
 * probing, and in both cases the useful answer is `400` naming the field. Silently ignoring it
 * means the client's author believes the field was honoured.
 *
 * Every field is optional because this is a patch, but sending none of them is refused — an empty
 * patch is a mistake, and answering `200` to a mistake teaches the caller that it worked.
 */
export const updateProfileBodySchema = z
  .strictObject({
    displayName: boundedTextSchema(2, 60).optional(),
    /** null clears the bio. */
    bio: boundedTextSchema(1, 500).nullable().optional(),
    /** RN23. The resident may turn this back off at any time. */
    showsUnit: z.boolean().optional(),
    /**
     * The complete list of skills, not a delta: the server replaces what is there. A delta API
     * would need add/remove endpoints and an ordering contract to go with them, for no gain at
     * this size.
     */
    skills: z
      .array(
        z.strictObject({
          skillId: idSchema,
          note: boundedTextSchema(1, 200).nullable().optional(),
        }),
      )
      .max(20)
      .optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    message: 'send at least one field to change',
  });

export type UpdateProfileBody = z.infer<typeof updateProfileBodySchema>;

/**
 * What the resident sees of their own profile. Wider than the public view — it has to show the bio
 * and the unit-visibility switch — but it is still an allowlist, not the row.
 */
export const ownProfileSchema = z.strictObject({
  displayName: z.string(),
  bio: z.string().nullable(),
  showsUnit: z.boolean(),
  /** The unit as the resident's neighbours would see it right now: null while masked. */
  unitAsSeenByNeighbours: z.string().nullable(),
  skills: z.array(residentSkillSchema),
});

export type OwnProfile = z.infer<typeof ownProfileSchema>;
