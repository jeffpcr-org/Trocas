/**
 * The one place in the application allowed to read `process.env`. The ESLint configuration enforces
 * that; everything else receives configuration as an argument.
 *
 * Configuration is validated before the server opens a port. A service that boots with a missing or
 * nonsensical value and then fails on request 400 is far harder to diagnose than one that refuses to
 * start and says which variable is wrong — so this module throws, loudly, with the variable named.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { z } from 'zod';
import { authModeSchema, type AuthMode } from '@trocas/contract';

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace'] as const;

/**
 * Catches the most common setup mistake: copying `.env.example` and running without editing it.
 * The placeholders are written in angle brackets precisely so they are recognisable here.
 */
const notAPlaceholder = (label: string) =>
  z.string().refine((value) => !/[<>]/.test(value), {
    message: `${label} still contains a <PLACEHOLDER> from .env.example — replace it with a real local value`,
  });

const databaseEnvSchema = z.object({
  POSTGRES_HOST: z.string().min(1),
  POSTGRES_PORT: z.coerce.number().int().min(1).max(65535),
  POSTGRES_USER: notAPlaceholder('POSTGRES_USER').min(1),
  POSTGRES_PASSWORD: notAPlaceholder('POSTGRES_PASSWORD').min(1),
  POSTGRES_DB: z.string().min(1),
  POSTGRES_TEST_DB: z.string().min(1).optional(),
});

const appEnvSchema = databaseEnvSchema.extend({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().min(1).max(65535).default(3333),
  HOST: z.string().min(1).default('127.0.0.1'),

  /**
   * No default. A missing value stops the boot rather than falling back to `mock`, which is the
   * permissive option — the one that lets any caller assume any identity.
   */
  TROCAS_AUTH_MODE: authModeSchema,

  CORS_ALLOWED_ORIGINS: z.string().default(''),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(300),
  RATE_LIMIT_WINDOW: z.string().min(1).default('1 minute'),
});

export interface DatabaseConfig {
  readonly host: string;
  readonly port: number;
  readonly user: string;
  readonly password: string;
  readonly database: string;
  /** Only set when the environment declares one. The integration suite requires it. */
  readonly testDatabase: string | undefined;
}

export interface AppConfig {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly port: number;
  readonly host: string;
  readonly authMode: AuthMode;
  readonly corsAllowedOrigins: readonly string[];
  readonly logLevel: (typeof LOG_LEVELS)[number];
  readonly rateLimit: { readonly max: number; readonly window: string };
  readonly database: DatabaseConfig;
}

/**
 * Loads `.env` from the repository root when it exists, so a command works the same whether it was
 * started from the root or from `apps/api`.
 *
 * Node does not let a file override a variable that is already set in the real environment, which is
 * the behaviour we want: a value injected by a host wins over a leftover local file.
 */
function loadDotEnvFile(): void {
  let directory = resolve(process.cwd());

  for (let depth = 0; depth < 5; depth += 1) {
    const candidate = join(directory, '.env');
    if (existsSync(candidate)) {
      assertNoByteOrderMark(candidate);
      process.loadEnvFile(candidate);
      return;
    }
    const parent = dirname(directory);
    if (parent === directory) return;
    directory = parent;
  }
}

/**
 * Refuses a `.env` that starts with a UTF-8 byte-order mark.
 *
 * Node does not strip it, so the three bytes become part of the first variable's *name*: the file
 * looks perfect in an editor, every line after the first works, and only the first variable is
 * mysteriously missing. It is a genuinely nasty half-hour, and it is easy to produce on Windows —
 * `Set-Content -Encoding utf8` in PowerShell 5.1 adds a BOM, and so does Notepad.
 *
 * Caught here with the fix in the message, rather than silently reinterpreting the bytes: a
 * configuration file is the last place to guess at what somebody meant.
 */
function assertNoByteOrderMark(path: string): void {
  const start = readFileSync(path).subarray(0, 3);

  if (start[0] === 0xef && start[1] === 0xbb && start[2] === 0xbf) {
    throw new ConfigurationError([
      `${path} begins with a UTF-8 byte-order mark, which makes the first variable in it unreadable.`,
      'Save the file as UTF-8 without a BOM. In PowerShell:',
      `  (Get-Content -Raw '${path}') | Set-Content -Encoding utf8NoBOM '${path}'`,
    ]);
  }
}

class ConfigurationError extends Error {
  constructor(issues: readonly string[]) {
    super(
      [
        'Refusing to start: the environment is not valid.',
        ...issues.map((i) => `  - ${i}`),
        '',
        'See .env.example for what each variable means.',
      ].join('\n'),
    );
    this.name = 'ConfigurationError';
  }
}

function describe(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const variable = issue.path.join('.') || '(environment)';
    return `${variable}: ${issue.message}`;
  });
}

let cachedDatabaseConfig: DatabaseConfig | undefined;
let cachedAppConfig: AppConfig | undefined;

/**
 * Database configuration alone. Used by the Prisma CLI wrapper, which must work for commands such
 * as `generate` without requiring the identity mode or the CORS list to be set.
 */
export function loadDatabaseConfig(): DatabaseConfig {
  if (cachedDatabaseConfig) return cachedDatabaseConfig;

  loadDotEnvFile();
  const parsed = databaseEnvSchema.safeParse(process.env);
  if (!parsed.success) throw new ConfigurationError(describe(parsed.error));

  cachedDatabaseConfig = {
    host: parsed.data.POSTGRES_HOST,
    port: parsed.data.POSTGRES_PORT,
    user: parsed.data.POSTGRES_USER,
    password: parsed.data.POSTGRES_PASSWORD,
    database: parsed.data.POSTGRES_DB,
    testDatabase: parsed.data.POSTGRES_TEST_DB,
  };
  return cachedDatabaseConfig;
}

export function loadAppConfig(): AppConfig {
  if (cachedAppConfig) return cachedAppConfig;

  loadDotEnvFile();
  const parsed = appEnvSchema.safeParse(process.env);
  if (!parsed.success) throw new ConfigurationError(describe(parsed.error));
  const raw = parsed.data;

  const corsAllowedOrigins = raw.CORS_ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  // In production, "no list" must not mean "any origin". Refusing here is the difference between a
  // deployment that does not start and one that starts wide open.
  if (raw.NODE_ENV === 'production' && corsAllowedOrigins.length === 0) {
    throw new ConfigurationError([
      'CORS_ALLOWED_ORIGINS: required when NODE_ENV=production — an empty list would allow every origin',
    ]);
  }

  cachedAppConfig = {
    nodeEnv: raw.NODE_ENV,
    port: raw.PORT,
    host: raw.HOST,
    authMode: raw.TROCAS_AUTH_MODE,
    corsAllowedOrigins,
    logLevel: raw.LOG_LEVEL,
    rateLimit: { max: raw.RATE_LIMIT_MAX, window: raw.RATE_LIMIT_WINDOW },
    database: {
      host: raw.POSTGRES_HOST,
      port: raw.POSTGRES_PORT,
      user: raw.POSTGRES_USER,
      password: raw.POSTGRES_PASSWORD,
      database: raw.POSTGRES_DB,
      testDatabase: raw.POSTGRES_TEST_DB,
    },
  };
  return cachedAppConfig;
}

/**
 * Assembles a connection string in memory, for the one consumer that cannot take the parts
 * separately: the Prisma migration CLI.
 *
 * Built with the URL API rather than by concatenation, so a password containing `@`, `:`, `/` or `#`
 * is percent-encoded instead of silently producing a URL that points somewhere else.
 *
 * The result is a credential. Pass it through the environment of a child process; never log it,
 * never write it to a file, never include it in an error message.
 */
export function buildPostgresConnectionString(
  database: DatabaseConfig,
  databaseName: string = database.database,
): string {
  const url = new URL('postgresql://host');
  url.hostname = database.host;
  url.port = String(database.port);
  url.username = database.user;
  url.password = database.password;
  url.pathname = `/${databaseName}`;
  url.searchParams.set('schema', 'public');
  return url.href;
}

/** Test seam: lets a suite re-read the environment after changing it. */
export function resetConfigCacheForTests(): void {
  cachedDatabaseConfig = undefined;
  cachedAppConfig = undefined;
}
