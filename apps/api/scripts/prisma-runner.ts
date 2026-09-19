/**
 * Runs the Prisma CLI with a connection string that exists only in memory.
 *
 * The POSTGRES_* parts are validated, assembled here, and handed to the CLI through the environment
 * of a child process — not through a file, and not through a command line, where it would land in
 * shell history and in `ps` output for every other account on the machine.
 *
 * The CLI is launched with an argument array and no shell, so nothing in the arguments can be read as
 * a command.
 *
 * Used by `scripts/prisma.ts` (the npm scripts) and by the integration suite's global setup, which
 * points it at the test database.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { buildPostgresConnectionString, loadDatabaseConfig } from '../src/bootstrap/env.js';

/**
 * Commands that only read the schema file. `generate` produces types and never opens a socket, so
 * requiring database credentials for it would stop a fresh clone from type-checking before PostgreSQL
 * had been set up.
 */
const COMMANDS_WITHOUT_DATABASE = new Set([
  'generate',
  'validate',
  'format',
  'version',
  '--version',
  '-v',
  'debug',
]);

const API_ROOT = fileURLToPath(new URL('..', import.meta.url));

function resolvePrismaEntryPoint(): string {
  const require = createRequire(import.meta.url);
  const manifestPath = require.resolve('prisma/package.json');
  const manifest: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'));

  if (typeof manifest !== 'object' || manifest === null || !('bin' in manifest)) {
    throw new Error('The prisma package does not declare a bin entry. Reinstall dependencies.');
  }

  const { bin } = manifest;
  const relative =
    typeof bin === 'string'
      ? bin
      : typeof bin === 'object' && bin !== null && 'prisma' in bin
        ? bin.prisma
        : undefined;

  if (typeof relative !== 'string') {
    throw new Error('Could not determine the Prisma CLI entry point. Reinstall dependencies.');
  }

  return join(dirname(manifestPath), relative);
}

export function runPrisma(args: readonly string[], databaseName?: string): void {
  if (args.length === 0) throw new Error('runPrisma needs at least one argument.');

  const childEnv: NodeJS.ProcessEnv = { ...process.env };

  if (!COMMANDS_WITHOUT_DATABASE.has(args[0] ?? '')) {
    const database = loadDatabaseConfig();
    const target = databaseName ?? process.env['TROCAS_PRISMA_DATABASE'] ?? database.database;

    childEnv['DATABASE_URL'] = buildPostgresConnectionString(database, target);
    // Propagated so that the seed command Prisma spawns after `migrate reset` writes to the same
    // database this call is targeting, rather than to the development one.
    childEnv['TROCAS_PRISMA_DATABASE'] = target;
  }

  const result = spawnSync(process.execPath, [resolvePrismaEntryPoint(), ...args], {
    stdio: 'inherit',
    env: childEnv,
    // The API's package root, so the CLI finds prisma.config.ts and the schema regardless of where
    // the command was started from.
    cwd: API_ROOT,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`prisma ${args.join(' ')} exited with status ${String(result.status)}`);
  }
}

/**
 * Runs the seed against a chosen database.
 *
 * Called explicitly rather than relying on Prisma running `migrations.seed` after `migrate reset`:
 * with Prisma 7 that hook does not fire, and a reset that silently leaves an empty database produces
 * a test run where every authenticated request answers 401 for no visible reason. Better to seed where
 * you can see it happening.
 */
export function runSeed(databaseName?: string): void {
  const database = loadDatabaseConfig();
  const target = databaseName ?? database.database;
  const seedPath = fileURLToPath(new URL('../prisma/seed.ts', import.meta.url));

  const result = spawnSync(process.execPath, ['--import', 'tsx', seedPath], {
    stdio: 'inherit',
    env: { ...process.env, TROCAS_PRISMA_DATABASE: target },
    cwd: API_ROOT,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`seeding ${target} exited with status ${String(result.status)}`);
  }
}
