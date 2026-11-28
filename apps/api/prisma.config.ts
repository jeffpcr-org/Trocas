import process from 'node:process';
import { defineConfig } from 'prisma/config';

/**
 * Prisma CLI configuration.
 *
 * `datasource.url` is read from the environment rather than written here, and the only thing that
 * ever puts it there is `scripts/prisma.ts`: it validates the separate POSTGRES_* values, assembles
 * the connection string in memory, and passes it through the environment of a child process. So a
 * password never sits in a file, in shell history, or in the argument list that every other user on
 * the machine can read out of `ps`.
 *
 * Always go through the wrapper (`npm run db:migrate`, `npm run db:reset`, ...). Calling
 * `npx prisma migrate` directly finds no URL and stops — which is the intended outcome, not a gap.
 *
 * Commands that only read the schema, such as `generate`, need no URL at all and get none.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: process.env['DATABASE_URL'],
  },
  migrations: {
    seed: 'tsx prisma/seed.ts',
  },
});
