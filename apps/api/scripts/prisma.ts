/**
 * The Prisma CLI, as the npm scripts invoke it.
 *
 *   npm run db:migrate            -> migrate dev
 *   npm run db:migrate:deploy     -> migrate deploy
 *   npm run db:reset              -> migrate reset --force
 *   npm run db:generate           -> generate
 *   npm run db:studio             -> studio
 *
 * Always go through these rather than `npx prisma`, which finds no connection string. Set
 * TROCAS_PRISMA_DATABASE to target a database other than POSTGRES_DB.
 *
 * The work is in `prisma-runner.ts`, which the integration suite reuses.
 */
import process from 'node:process';
import { runPrisma } from './prisma-runner.js';

const args = process.argv.slice(2);

if (args.length === 0) {
  console.error('Usage: tsx scripts/prisma.ts <prisma command> [...args]');
  process.exit(2);
}

try {
  runPrisma(args);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
