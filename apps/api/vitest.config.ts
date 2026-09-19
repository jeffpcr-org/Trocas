import { defineConfig } from 'vitest/config';

/**
 * Two projects, because they have different prerequisites.
 *
 * `unit` needs nothing but Node, so a colleague can run it before PostgreSQL is set up and while
 * offline. `integration` runs against a real database — the same engine and the same migrations as
 * production would use, because a suite that proves isolation against a mocked repository proves
 * only that the mock was written to agree with it.
 *
 *   npm run test:unit
 *   npm run test:integration
 *   npm test                      # both
 */
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.ts'],
          environment: 'node',
          // Migrates and seeds the test database once for the whole run.
          globalSetup: ['tests/integration/global-setup.ts'],
          // The suites share one database. Running the files in sequence keeps a write in one from
          // changing what another is asserting about.
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
