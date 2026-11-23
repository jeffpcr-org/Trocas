import { blockWindowSchema, blockWindowsListResponseSchema } from '@trocas/contract';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  actingAs,
  ANA,
  CLARA,
  createMarketFixture,
  HORIZONTE,
  JARDINS,
  JOAO,
  removeMarketData,
  someCategoryId,
  startTestServer,
  testDatabase,
  userIdIn,
  type MarketFixture,
} from './helpers.js';

/**
 * Block windows (epic G, F13): the manager pauses new exchanges for a period, residents read why,
 * and the pause is lifted when it ends or when the manager closes it (RN12, RN19, NF07).
 */
const server = await startTestServer();
const database = testDatabase();
const createdWindowIds: string[] = [];
let fixture: MarketFixture;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

beforeAll(async () => {
  fixture = await createMarketFixture(database, JARDINS);
});

afterAll(async () => {
  await database.auditLog.deleteMany({ where: { objectId: { in: createdWindowIds } } });
  await database.blockWindow.deleteMany({ where: { id: { in: createdWindowIds } } });
  await removeMarketData(database, {
    listingIds: [fixture.listingId],
    noticeIds: [fixture.noticeId],
  });
  await server.app.close();
  await server.database.$disconnect();
  await database.$disconnect();
});

async function call(
  method: 'GET' | 'POST',
  url: string,
  as: string,
  payload?: Record<string, unknown>,
  condominium: string = JARDINS,
) {
  return server.app.inject({
    method,
    url,
    headers: actingAs(as, condominium),
    ...(payload === undefined ? {} : { payload }),
  });
}

/** Opens a window as the manager and remembers it for cleanup. */
async function open(startsAt: Date, endsAt: Date, reason = 'Obra no hall de entrada') {
  const response = await call('POST', '/api/v1/manager/block-windows', ANA, {
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    reason,
  });
  if (response.statusCode === 201) {
    createdWindowIds.push(blockWindowSchema.parse(response.json()).id);
  }
  return response;
}

async function close(windowId: string) {
  return call('POST', `/api/v1/manager/block-windows/${windowId}/close`, ANA);
}

/**
 * Clara asks for an exchange on a fresh listing by Seu João, so the answer depends only on the block
 * window — never on an exchange already open from an earlier test. The listing is removed afterwards.
 */
async function requestExchangeAsClara() {
  const condominium = await database.condominium.findUniqueOrThrow({
    where: { externalId: JARDINS },
    select: { id: true },
  });
  const listing = await database.listing.create({
    data: {
      condominiumId: condominium.id,
      authorId: await userIdIn(database, JARDINS, JOAO),
      categoryId: await someCategoryId(database),
      kind: 'offer',
      title: 'Fixture: aula de violão',
      description: 'Anúncio criado pelo teste de bloqueio e removido ao final.',
      status: 'active',
    },
    select: { id: true },
  });

  const response = await call('POST', '/api/v1/exchanges', CLARA, { listingId: listing.id });
  await removeMarketData(database, { listingIds: [listing.id] });
  return response;
}

describe('a block window pauses new exchanges (F13, RN12)', () => {
  let windowId = '';

  it('lets the manager open a window in force now, and records it in the audit log', async () => {
    const now = Date.now();
    const response = await open(new Date(now - MINUTE), new Date(now + HOUR), 'TEXTO-FORA-DO-LOG');

    expect(response.statusCode).toBe(201);
    const window = blockWindowSchema.parse(response.json());
    expect(window.status).toBe('active');
    expect(window.closedAt).toBeNull();
    windowId = window.id;

    const entries = await database.auditLog.findMany({ where: { objectId: window.id } });
    expect(entries.map((entry) => entry.action)).toEqual(['block_window_opened']);
    // The log records that it happened and who did it, not the reason text.
    expect(JSON.stringify(entries)).not.toContain('TEXTO-FORA-DO-LOG');
  });

  it('shows residents the window and its reason', async () => {
    const response = await call('GET', '/api/v1/block-windows', CLARA);
    expect(response.statusCode).toBe(200);

    const page = blockWindowsListResponseSchema.parse(response.json());
    const shown = page.items.find((item) => item.id === windowId);
    expect(shown?.status).toBe('active');
    expect(shown?.reason).toBe('TEXTO-FORA-DO-LOG');
  });

  it('refuses a new exchange while the window is in force', async () => {
    const response = await requestExchangeAsClara();
    expect(response.statusCode).toBe(422);
    expect(response.json<{ error: string }>().error).toBe('rule_violation');
  });

  it('refuses a second window that overlaps an open one', async () => {
    const now = Date.now();
    const response = await open(new Date(now + 10 * MINUTE), new Date(now + 2 * HOUR));
    expect(response.statusCode).toBe(409);
  });

  it('lets the manager close it early, records that, and lifts the pause', async () => {
    const response = await close(windowId);
    expect(response.statusCode).toBe(200);

    const window = blockWindowSchema.parse(response.json());
    expect(window.status).toBe('ended');
    expect(window.closedAt).not.toBeNull();

    const actions = (
      await database.auditLog.findMany({
        where: { objectId: windowId },
        orderBy: { createdAt: 'asc' },
      })
    ).map((entry) => entry.action);
    expect(actions).toEqual(['block_window_opened', 'block_window_closed']);

    const exchange = await requestExchangeAsClara();
    expect(exchange.statusCode).toBe(201);
  });

  it('refuses to close a window twice', async () => {
    expect((await close(windowId)).statusCode).toBe(409);
  });

  it('no longer shows residents a closed window, but keeps it in the manager’s list', async () => {
    const resident = blockWindowsListResponseSchema.parse(
      (await call('GET', '/api/v1/block-windows', CLARA)).json(),
    );
    expect(resident.items.map((item) => item.id)).not.toContain(windowId);

    const manager = blockWindowsListResponseSchema.parse(
      (await call('GET', '/api/v1/manager/block-windows?limit=100', ANA)).json(),
    );
    expect(manager.items.find((item) => item.id === windowId)?.status).toBe('ended');
  });
});

describe('what a block window must have (RN19)', () => {
  it('refuses an end before the start', async () => {
    const now = Date.now();
    const response = await open(new Date(now + 2 * HOUR), new Date(now + HOUR));
    expect(response.statusCode).toBe(400);
  });

  it('refuses a window that has already ended', async () => {
    const now = Date.now();
    const response = await open(new Date(now - 2 * HOUR), new Date(now - HOUR));
    expect(response.statusCode).toBe(422);
  });

  it('refuses a window without a reason', async () => {
    const now = Date.now();
    const response = await open(new Date(now + HOUR), new Date(now + 2 * HOUR), '  ');
    expect(response.statusCode).toBe(400);
  });

  it('lets the manager call off a window that has not started yet', async () => {
    const now = Date.now();
    const created = await open(new Date(now + 3 * HOUR), new Date(now + 4 * HOUR));
    expect(created.statusCode).toBe(201);
    const window = blockWindowSchema.parse(created.json());
    expect(window.status).toBe('scheduled');

    const closed = await close(window.id);
    expect(closed.statusCode).toBe(200);
    expect(blockWindowSchema.parse(closed.json()).status).toBe('ended');
  });
});

describe('who may open a block window', () => {
  it('refuses a resident', async () => {
    const now = Date.now();
    const response = await call('POST', '/api/v1/manager/block-windows', CLARA, {
      startsAt: new Date(now + HOUR).toISOString(),
      endsAt: new Date(now + 2 * HOUR).toISOString(),
      reason: 'Tentativa de morador',
    });
    expect(response.statusCode).toBe(403);
  });

  it('keeps a window in its own condominium', async () => {
    const now = Date.now();
    const created = await open(new Date(now + 5 * HOUR), new Date(now + 6 * HOUR), 'Só no Jardins');
    const window = blockWindowSchema.parse(created.json());

    const horizonte = blockWindowsListResponseSchema.parse(
      (await call('GET', '/api/v1/block-windows', CLARA, undefined, HORIZONTE)).json(),
    );
    expect(horizonte.items.map((item) => item.id)).not.toContain(window.id);

    // And the manager of the other condominium cannot close it.
    const response = await call(
      'POST',
      `/api/v1/manager/block-windows/${window.id}/close`,
      ANA,
      undefined,
      HORIZONTE,
    );
    expect(response.statusCode).toBe(404);
  });
});
