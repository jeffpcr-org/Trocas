import { PrismaPg } from '@prisma/adapter-pg';
import type { DatabaseConfig } from '../bootstrap/env.js';
import { PrismaClient } from '../generated/prisma/client.js';

export type Database = PrismaClient;

/**
 * Builds the database client.
 *
 * The credentials are handed to the driver as separate fields rather than as a connection string.
 * That keeps a password out of anything that stringifies configuration — an error message, a log
 * line, a crash report — and removes the percent-encoding trap where a password containing `@` or
 * `/` silently produces a URL pointing somewhere unintended.
 *
 * Every query Prisma builds is parameterised by construction, which is the reason it is here at all:
 * it removes SQL injection as a category rather than as a thing to remember.
 */
export function createDatabase(config: DatabaseConfig, databaseName?: string): Database {
  const adapter = new PrismaPg({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: databaseName ?? config.database,
  });

  return new PrismaClient({ adapter });
}

/**
 * Used by `GET /health`. Deliberately reports only reachable or not: the exception text could name
 * the host, the user or the database, and a health endpoint is not the place to publish those.
 */
export async function checkDatabase(database: Database): Promise<'ok' | 'unreachable'> {
  try {
    await database.$queryRaw`SELECT 1`;
    return 'ok';
  } catch {
    return 'unreachable';
  }
}
