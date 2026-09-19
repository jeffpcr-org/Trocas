import { DEV_CONDOMINIUM_HEADER, DEV_USER_HEADER, type SessionContext } from '@trocas/contract';
import { loadAppConfig, loadDatabaseConfig, type AppConfig } from '../../src/bootstrap/env.js';
import { createDatabase, type Database } from '../../src/infra/database.js';
import { buildServer, type BuiltServer } from '../../src/server.js';

/** The two seeded condominiums, by their external id. */
export const HORIZONTE = 'condo_torres_60';
export const JARDINS = 'condo_ruas_60';

/** Seed users that exist in **both** condominiums, which is the whole point of them. */
export const CLARA = 'usr_clara';
export const JOAO = 'usr_joao';
export const ANA = 'usr_ana';

/**
 * Configuration for the suites: the real configuration, pointed at the test database.
 *
 * The rate limit is raised because a test file makes more requests in a second than a person does in
 * an hour, and the limit is not what these suites are checking. Logging is silenced so a failure is
 * readable.
 */
export function testConfig(): AppConfig {
  const base = loadAppConfig();
  const database = loadDatabaseConfig();

  if (database.testDatabase === undefined) {
    throw new Error('POSTGRES_TEST_DB is required to run the integration suite.');
  }

  return {
    ...base,
    nodeEnv: 'test',
    logLevel: 'fatal',
    rateLimit: { max: 100_000, window: '1 minute' },
    database: { ...database, database: database.testDatabase },
  };
}

export async function startTestServer(): Promise<BuiltServer> {
  return buildServer({ config: testConfig() });
}

export function testDatabase(): Database {
  const config = testConfig();
  return createDatabase(config.database);
}

/** The identity headers for a seed user. Omit the condominium to exercise the ambiguous case. */
export function actingAs(
  externalUserId: string,
  condominiumExternalId?: string,
): Record<string, string> {
  return {
    [DEV_USER_HEADER]: externalUserId,
    ...(condominiumExternalId === undefined
      ? {}
      : { [DEV_CONDOMINIUM_HEADER]: condominiumExternalId }),
  };
}

/** Resolves a seed user to the internal ids the API works with. */
export async function resolveSession(
  database: Database,
  externalUserId: string,
  condominiumExternalId: string,
): Promise<SessionContext> {
  const user = await database.user.findFirstOrThrow({
    where: { externalUserId, condominium: { externalId: condominiumExternalId } },
    select: { id: true, condominiumId: true, role: true },
  });

  return { userId: user.id, condominiumId: user.condominiumId, role: user.role };
}

/** One resident id from a condominium, for probing a route from the other one. */
export async function someResidentIdIn(
  database: Database,
  condominiumExternalId: string,
  excludeExternalUserId?: string,
): Promise<string> {
  const user = await database.user.findFirstOrThrow({
    where: {
      condominium: { externalId: condominiumExternalId },
      ...(excludeExternalUserId === undefined
        ? {}
        : { externalUserId: { not: excludeExternalUserId } }),
    },
    select: { id: true },
    orderBy: { externalUserId: 'asc' },
  });

  return user.id;
}
