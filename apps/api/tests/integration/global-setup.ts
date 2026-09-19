import { loadDatabaseConfig } from '../../src/bootstrap/env.js';
import { runPrisma, runSeed } from '../../scripts/prisma-runner.js';

/**
 * Prepares the integration database once per run: drops it, applies every migration, and seeds both
 * condominiums.
 *
 * It runs against `POSTGRES_TEST_DB`, and it refuses to run without that variable rather than falling
 * back to `POSTGRES_DB` — a default here would mean one absent-minded `npm test` erases a colleague's
 * development data.
 *
 * `migrate reset` rather than `migrate deploy`: the suites assert on exact counts and on which
 * condominium a row belongs to, so they need a known starting state, not whatever the last run left
 * behind.
 */
export default async function setup(): Promise<void> {
  const database = loadDatabaseConfig();

  if (database.testDatabase === undefined || database.testDatabase.trim().length === 0) {
    throw new Error(
      'POSTGRES_TEST_DB is not set. The integration suite refuses to run against POSTGRES_DB, which holds your development data.',
    );
  }

  if (database.testDatabase === database.database) {
    throw new Error(
      `POSTGRES_TEST_DB and POSTGRES_DB are both "${database.database}". The integration suite drops its database on every run, so they must differ.`,
    );
  }

  // Synchronous by nature — the suites cannot start before the schema exists. Wrapped so the failure
  // is reported by Vitest rather than as an unhandled rejection.
  await Promise.resolve();

  runPrisma(['migrate', 'reset', '--force'], database.testDatabase);
  runSeed(database.testDatabase);
}
