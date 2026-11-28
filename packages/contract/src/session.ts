import { z } from 'zod';
import { externalIdSchema, idSchema } from './common.js';

export const ROLES = ['resident', 'manager'] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

export const AUTH_MODES = ['mock', 'platform'] as const;
export const authModeSchema = z.enum(AUTH_MODES);
export type AuthMode = z.infer<typeof authModeSchema>;

/**
 * Everything the server knows about who is calling. Produced only by a SessionProvider, and the
 * single source of `condominiumId` for every query in the application.
 *
 * Readonly on purpose: a handler that could reassign `condominiumId` is a handler that can be made
 * to read another tenant.
 */
export interface SessionContext {
  readonly userId: string;
  readonly condominiumId: string;
  readonly role: Role;
}

/**
 * Headers that carry the mocked identity in development.
 *
 * Two headers, not one. The mock CSVs reuse the same `usuario_id` across both condominiums —
 * `usr_clara` exists in the towers and in the streets — so a single header would be ambiguous, and
 * resolving an ambiguous identity to "probably the first match" is precisely how a tenant leak
 * begins. The API answers `session_ambiguous` instead of choosing.
 */
export const DEV_USER_HEADER = 'x-trocas-dev-user';
export const DEV_CONDOMINIUM_HEADER = 'x-trocas-dev-condominium';

export const devIdentityHeadersSchema = z.object({
  [DEV_USER_HEADER]: externalIdSchema,
  [DEV_CONDOMINIUM_HEADER]: externalIdSchema.optional(),
});

/** `GET /api/v1/me` — the caller's own session. Wider than a public profile, narrower than the row. */
export const currentUserSchema = z.strictObject({
  id: idSchema,
  externalUserId: externalIdSchema,
  fullName: z.string(),
  displayName: z.string(),
  email: z.email(),
  role: roleSchema,
  condominium: z.strictObject({
    id: idSchema,
    externalId: externalIdSchema,
    name: z.string(),
    city: z.string(),
    state: z.string().length(2),
  }),
  unit: z.strictObject({
    id: idSchema,
    code: z.string(),
    number: z.string(),
    complement: z.string().nullable(),
    location: z.strictObject({
      id: idSchema,
      name: z.string(),
      type: z.enum(['tower', 'street']),
    }),
  }),
  profile: z.strictObject({
    bio: z.string().nullable(),
    /** RN23: false by default, and the resident can turn it back off. */
    showsUnit: z.boolean(),
  }),
});

export type CurrentUser = z.infer<typeof currentUserSchema>;
