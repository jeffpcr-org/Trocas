import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  actingAs,
  CLARA,
  JARDINS,
  removeMarketData,
  someCategoryId,
  startTestServer,
  testDatabase,
} from './helpers.js';

/**
 * NF08 — the board and a profile answer in under 500 ms at the 95th percentile, with 60 units and 200
 * listings.
 *
 * A light load test, run with the rest of the suite so it is checked on every pull request:
 *
 *   npm run test:perf --workspace @trocas/api
 *
 * - The server listens on a real port and is called over HTTP with `fetch`, so the time includes
 *   parsing, routing, the session lookup, validation, the database and serialisation.
 * - The condominium is topped up to 200 active listings, spread over its residents (the seed already
 *   has 60 units).
 * - After a warm-up, each route is called 300 times, 10 at a time — ten neighbours opening the app
 *   in the same instant, repeatedly.
 * - The numbers are printed as a table, so the CI log of each run is the record.
 *
 * It runs against the local database, so it measures the application and its queries, not a
 * network or a production server.
 */
const server = await startTestServer();
const database = testDatabase();

const TARGET_LISTINGS = 200;
const REQUESTS = 300;
const CONCURRENCY = 10;
const WARM_UP = 20;
const BUDGET_MS = 500;
const FIXTURE_TITLE = 'Fixture NF08';

let baseUrl = '';
const createdListingIds: string[] = [];
let residentIds: string[] = [];
const results: { route: string; p50: number; p95: number; max: number }[] = [];

beforeAll(async () => {
  const condominium = await database.condominium.findUniqueOrThrow({
    where: { externalId: JARDINS },
    select: { id: true, _count: { select: { units: true } } },
  });
  expect(condominium._count.units).toBeGreaterThanOrEqual(60);

  const residents = await database.user.findMany({
    where: { condominiumId: condominium.id, active: true, role: 'resident' },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  residentIds = residents.map((resident) => resident.id);

  const existing = await database.listing.count({
    where: { condominiumId: condominium.id, status: 'active' },
  });
  const missing = Math.max(0, TARGET_LISTINGS - existing);
  const categoryId = await someCategoryId(database);

  for (let index = 0; index < missing; index += 1) {
    const listing = await database.listing.create({
      data: {
        condominiumId: condominium.id,
        authorId: residentIds[index % residentIds.length] ?? '',
        categoryId,
        kind: index % 3 === 0 ? 'request' : 'offer',
        title: `${FIXTURE_TITLE} ${index + 1}`,
        description: 'Anúncio criado pelo teste de desempenho NF08 e removido ao final.',
        status: 'active',
      },
      select: { id: true },
    });
    createdListingIds.push(listing.id);
  }

  await server.app.listen({ host: '127.0.0.1', port: 0 });
  const address = server.app.server.address();
  if (address === null || typeof address === 'string') throw new Error('No port to call.');
  baseUrl = `http://127.0.0.1:${address.port}`;
}, 120_000);

afterAll(async () => {
  console.table(results);
  await removeMarketData(database, { listingIds: createdListingIds });
  await server.app.close();
  await server.database.$disconnect();
  await database.$disconnect();
});

function percentile(sorted: readonly number[], p: number): number {
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)] ?? 0;
}

async function timed(path: string): Promise<number> {
  const started = performance.now();
  const response = await fetch(`${baseUrl}${path}`, { headers: actingAs(CLARA, JARDINS) });
  await response.arrayBuffer();
  const elapsed = performance.now() - started;
  expect(response.status).toBe(200);
  return elapsed;
}

async function measure(route: string, pathFor: (index: number) => string) {
  for (let index = 0; index < WARM_UP; index += 1) await timed(pathFor(index));

  const samples: number[] = [];
  for (let start = 0; start < REQUESTS; start += CONCURRENCY) {
    const batch = Array.from({ length: CONCURRENCY }, (_, offset) =>
      timed(pathFor(start + offset)),
    );
    samples.push(...(await Promise.all(batch)));
  }

  const sorted = [...samples].sort((a, b) => a - b);
  const row = {
    route,
    p50: Math.round(percentile(sorted, 50)),
    p95: Math.round(percentile(sorted, 95)),
    max: Math.round(sorted.at(-1) ?? 0),
  };
  results.push(row);
  return row;
}

describe('NF08: the board and a profile stay under 500 ms (p95) with 60 units and 200 listings', () => {
  it('has the volume the requirement describes', async () => {
    const condominium = await database.condominium.findUniqueOrThrow({
      where: { externalId: JARDINS },
      select: { id: true },
    });
    const active = await database.listing.count({
      where: { condominiumId: condominium.id, status: 'active' },
    });
    expect(active).toBeGreaterThanOrEqual(TARGET_LISTINGS);
  });

  it('GET /api/v1/listings', async () => {
    const row = await measure('GET /api/v1/listings', () => '/api/v1/listings');
    expect(row.p95).toBeLessThan(BUDGET_MS);
  }, 120_000);

  it('GET /api/v1/residents/:id', async () => {
    const row = await measure(
      'GET /api/v1/residents/:id',
      (index) => `/api/v1/residents/${residentIds[index % residentIds.length] ?? ''}`,
    );
    expect(row.p95).toBeLessThan(BUDGET_MS);
  }, 120_000);
});
