import { z } from 'zod';
import { externalIdSchema } from './common.js';
import { roleSchema } from './session.js';

/**
 * `GET /api/v1/dev/seed-users` — the list behind the seed-user selector.
 *
 * This route exists only when `TROCAS_AUTH_MODE=mock`, and it is not merely hidden: it is never
 * registered with the router in any other mode, so there is no handler to reach and nothing to
 * forget to guard. An endpoint that enumerates the identities a caller may assume is a
 * development tool, and the way to keep a development tool out of production is for it not to be
 * there.
 *
 * The clients label the selector as a development tool in visible text, not behind a discreet icon.
 * Someone looking at the screen during the review should be able to tell that there is no real
 * authentication happening.
 */
export const seedUserSchema = z.strictObject({
  externalUserId: externalIdSchema,
  condominiumExternalId: externalIdSchema,
  condominiumName: z.string(),
  displayName: z.string(),
  role: roleSchema,
  /**
   * Shown so a developer can tell the two Claras apart in the picker. The data is synthetic and the
   * route only exists in mock mode; a resident's unit is never exposed this way through any route
   * that runs outside it.
   */
  unitCode: z.string(),
});

export type SeedUser = z.infer<typeof seedUserSchema>;

export const seedUsersResponseSchema = z.array(seedUserSchema);
