import type { SessionContext } from '@trocas/contract';
import type { Database } from '../infra/database.js';
import { errors } from '../infra/errors.js';

/**
 * Whether the caller is still an active resident (RN03).
 *
 * Read from the database on each request that needs it rather than carried in the session: a person
 * deactivated by the host platform a minute ago must stop being able to publish now, not when their
 * session next expires. The tenant filter is in the same query, like every other read here.
 */
export async function callerIsActive(
  database: Database,
  session: SessionContext,
): Promise<boolean> {
  const row = await database.user.findFirst({
    where: { id: session.userId, condominiumId: session.condominiumId },
    select: { active: true },
  });

  if (row === null) throw errors.notFound();
  return row.active;
}

/** The same check as a guard, for the writes that an inactive resident may not perform. */
export async function requireActiveCaller(
  database: Database,
  session: SessionContext,
): Promise<void> {
  if (!(await callerIsActive(database, session))) {
    throw errors.ruleViolation('An inactive resident cannot do this (RN03).');
  }
}
