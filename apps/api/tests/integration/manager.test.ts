import {
  logExchangesResponseSchema,
  noticeSchema,
  noticesListResponseSchema,
  rankingResponseSchema,
} from '@trocas/contract';
import { afterAll, describe, expect, it } from 'vitest';
import {
  actingAs,
  ANA,
  BRUNO,
  CLARA,
  HORIZONTE,
  JARDINS,
  JOAO,
  removeMarketData,
  someCategoryId,
  startTestServer,
  testDatabase,
  userIdIn,
} from './helpers.js';

/**
 * The manager's panel and notice board (epic F): who is active, what is happening, and what the
 * condominium was told — and the lines the panel does not cross (RN02, RN09, RN18, RN21, NF07).
 */
const server = await startTestServer();
const database = testDatabase();
const createdListingIds: string[] = [];
const createdNoticeIds: string[] = [];

afterAll(async () => {
  await removeMarketData(database, { listingIds: createdListingIds, noticeIds: createdNoticeIds });
  await server.app.close();
  await server.database.$disconnect();
  await database.$disconnect();
});

const DAY = 24 * 60 * 60 * 1000;

async function call(
  method: 'GET' | 'POST' | 'PATCH',
  url: string,
  as: string,
  condominium: string,
  payload?: Record<string, unknown>,
) {
  return server.app.inject({
    method,
    url,
    headers: actingAs(as, condominium),
    ...(payload === undefined ? {} : { payload }),
  });
}

/** A listing by `author` in a condominium, created straight in the database. */
async function makeListing(condominium: string, author: string, title: string) {
  const condominiumRow = await database.condominium.findUniqueOrThrow({
    where: { externalId: condominium },
    select: { id: true },
  });
  const listing = await database.listing.create({
    data: {
      condominiumId: condominiumRow.id,
      authorId: await userIdIn(database, condominium, author),
      categoryId: await someCategoryId(database),
      kind: 'offer',
      title,
      description: 'Anúncio criado pelo teste do painel do síndico.',
      status: 'active',
    },
    select: { id: true, condominiumId: true },
  });
  createdListingIds.push(listing.id);
  return listing;
}

interface ExchangeOptions {
  readonly status?: 'requested' | 'completed' | 'cancelled';
  /** How long ago it was completed, in days. */
  readonly completedDaysAgo?: number;
  readonly cancellationReason?: string;
}

async function makeExchange(
  listing: { id: string; condominiumId: string },
  condominium: string,
  requester: string,
  provider: string,
  options: ExchangeOptions = {},
) {
  const status = options.status ?? 'completed';
  const completedAt =
    status === 'completed' ? new Date(Date.now() - (options.completedDaysAgo ?? 0) * DAY) : null;

  return database.exchange.create({
    data: {
      condominiumId: listing.condominiumId,
      listingId: listing.id,
      requesterId: await userIdIn(database, condominium, requester),
      providerId: await userIdIn(database, condominium, provider),
      status,
      ...(completedAt === null
        ? {}
        : { requesterConfirmedAt: completedAt, providerConfirmedAt: completedAt, completedAt }),
      ...(status === 'cancelled'
        ? {
            cancellationReason: options.cancellationReason ?? 'motivo',
            cancelledById: await userIdIn(database, condominium, requester),
            cancelledAt: new Date(),
          }
        : {}),
    },
    select: { id: true },
  });
}

describe('who may open the manager routes (RN02)', () => {
  it.each([
    ['GET', '/api/v1/manager/ranking'],
    ['GET', '/api/v1/manager/exchanges'],
    ['GET', '/api/v1/manager/notices'],
  ] as const)('refuses a resident on %s %s', async (method, url) => {
    const response = await call(method, url, CLARA, JARDINS);

    expect(response.statusCode).toBe(403);
    expect(response.json<{ error: string }>().error).toBe('forbidden_role');
  });

  it('refuses a resident who tries to publish a notice', async () => {
    const response = await call('POST', '/api/v1/manager/notices', CLARA, JARDINS, {
      title: 'Aviso falso',
      body: 'Um morador não publica aviso do síndico.',
    });

    expect(response.statusCode).toBe(403);
  });

  it('answers a resident before looking at the body, so nothing about it leaks', async () => {
    // An invalid body from a resident is 403, not 400: validation is not a way to probe the route.
    const response = await call('POST', '/api/v1/manager/notices', CLARA, JARDINS, { nope: 1 });
    expect(response.statusCode).toBe(403);
  });
});

describe('the ranking of active residents (F1)', () => {
  it('orders by completed exchanges, counting both sides of each one', async () => {
    const listing = await makeListing(JARDINS, JOAO, 'Ranking: marcenaria');
    // Seu João provides three, Clara takes part in two of them, Bruno in one.
    await makeExchange(listing, JARDINS, CLARA, JOAO);
    await makeExchange(listing, JARDINS, CLARA, JOAO);
    await makeExchange(listing, JARDINS, BRUNO, JOAO);

    const response = await call('GET', '/api/v1/manager/ranking', ANA, JARDINS);
    expect(response.statusCode).toBe(200);
    const ranking = rankingResponseSchema.parse(response.json());

    expect(ranking.period).toBe('30d');
    expect(ranking.items.map((entry) => [entry.displayName, entry.completedExchanges])).toEqual([
      ['Seu Joao', 3],
      ['Clara', 2],
      ['Bruno', 1],
    ]);
  });

  it('leaves out exchanges that were not completed', async () => {
    const listing = await makeListing(JARDINS, JOAO, 'Ranking: só concluídas');
    await makeExchange(listing, JARDINS, CLARA, JOAO, { status: 'requested' });
    await makeExchange(listing, JARDINS, CLARA, JOAO, { status: 'cancelled' });

    const response = await call('GET', '/api/v1/manager/ranking', ANA, JARDINS);
    const before = rankingResponseSchema.parse(response.json());
    const claraNow = before.items.find((entry) => entry.displayName === 'Clara');

    // The two above added nothing to the two completed ones from the previous test.
    expect(claraNow?.completedExchanges).toBe(2);
  });

  it('narrows to the period, counting from when the exchange was completed', async () => {
    const listing = await makeListing(JARDINS, JOAO, 'Ranking: período');
    await makeExchange(listing, JARDINS, BRUNO, JOAO, { completedDaysAgo: 100 });

    const bruno = async (period: string) =>
      rankingResponseSchema
        .parse((await call('GET', `/api/v1/manager/ranking?period=${period}`, ANA, JARDINS)).json())
        .items.find((entry) => entry.displayName === 'Bruno')?.completedExchanges;

    expect(await bruno('30d')).toBe(1);
    expect(await bruno('90d')).toBe(1);
    expect(await bruno('year')).toBe(2);
    expect(await bruno('all')).toBe(2);
  });

  it('cuts the list at the limit', async () => {
    const response = await call('GET', '/api/v1/manager/ranking?limit=1', ANA, JARDINS);
    expect(rankingResponseSchema.parse(response.json()).items).toHaveLength(1);
  });

  it('refuses an unknown period and unknown parameters', async () => {
    expect(
      (await call('GET', '/api/v1/manager/ranking?period=week', ANA, JARDINS)).statusCode,
    ).toBe(400);
    expect(
      (await call('GET', '/api/v1/manager/ranking?condominiumId=x', ANA, JARDINS)).statusCode,
    ).toBe(400);
  });

  it('does not count the other condominium’s exchanges', async () => {
    const response = await call('GET', '/api/v1/manager/ranking?period=all', ANA, HORIZONTE);
    const names = rankingResponseSchema
      .parse(response.json())
      .items.map((entry) => entry.displayName);

    // Seu João, Clara and Bruno all exist in both condominiums, and all of the above happened in one.
    expect(names).toEqual([]);
  });

  it('carries the reputation each person has, which is already public', async () => {
    const response = await call('GET', '/api/v1/manager/ranking', ANA, JARDINS);
    for (const entry of rankingResponseSchema.parse(response.json()).items) {
      expect(['no_reviews', 'forming', 'established']).toContain(entry.reputation.state);
    }
  });
});

describe('the exchange log (F3, RN09, RN21)', () => {
  it('lists states and dates, and never the conversation or the reasons', async () => {
    const listing = await makeListing(JARDINS, JOAO, 'Log: privacidade');
    const exchange = await makeExchange(listing, JARDINS, CLARA, JOAO, {
      status: 'cancelled',
      cancellationReason: 'MOTIVO-SECRETO-DO-CANCELAMENTO',
    });
    await database.exchangeMessage.create({
      data: {
        condominiumId: listing.condominiumId,
        exchangeId: exchange.id,
        authorId: await userIdIn(database, JARDINS, CLARA),
        body: 'MENSAGEM-PRIVADA-ENTRE-VIZINHOS',
      },
    });

    const response = await call('GET', '/api/v1/manager/exchanges?limit=100', ANA, JARDINS);
    expect(response.statusCode).toBe(200);

    const log = logExchangesResponseSchema.parse(response.json());
    const entry = log.items.find((item) => item.id === exchange.id);
    expect(entry?.status).toBe('cancelled');
    expect(entry?.requester.displayName).toBe('Clara');
    expect(entry?.provider.displayName).toBe('Seu Joao');

    // The point of this test: the manager gets the fact of the exchange, not what was said in it.
    expect(response.body).not.toContain('MENSAGEM-PRIVADA-ENTRE-VIZINHOS');
    expect(response.body).not.toContain('MOTIVO-SECRETO-DO-CANCELAMENTO');
    for (const forbidden of ['email', 'fullName', 'condominiumId', 'comment', 'reason']) {
      expect(response.body).not.toContain(forbidden);
    }
  });

  it('filters by group, like "Minhas trocas"', async () => {
    const response = await call(
      'GET',
      '/api/v1/manager/exchanges?group=closed&limit=100',
      ANA,
      JARDINS,
    );
    const statuses = logExchangesResponseSchema
      .parse(response.json())
      .items.map((item) => item.status);

    expect(statuses.length).toBeGreaterThan(0);
    expect(statuses.every((status) => status === 'cancelled' || status === 'declined')).toBe(true);
  });

  it('shows the manager exchanges they are not part of, which is the point of the log', async () => {
    const response = await call('GET', '/api/v1/manager/exchanges?limit=100', ANA, JARDINS);
    const log = logExchangesResponseSchema.parse(response.json());

    // Ana took part in none of these.
    expect(log.items.length).toBeGreaterThan(0);
    expect(
      log.items.some(
        (item) => item.requester.displayName === 'Ana' || item.provider.displayName === 'Ana',
      ),
    ).toBe(false);
  });

  it('paginates without repeating or skipping', async () => {
    const first = await call('GET', '/api/v1/manager/exchanges?limit=2', ANA, JARDINS);
    const firstPage = logExchangesResponseSchema.parse(first.json());
    expect(firstPage.items).toHaveLength(2);
    expect(firstPage.nextCursor).not.toBeNull();

    const second = await call(
      'GET',
      `/api/v1/manager/exchanges?limit=2&cursor=${String(firstPage.nextCursor)}`,
      ANA,
      JARDINS,
    );
    const secondIds = logExchangesResponseSchema.parse(second.json()).items.map((item) => item.id);

    expect(firstPage.items.map((item) => item.id).filter((id) => secondIds.includes(id))).toEqual(
      [],
    );
  });

  it('answers a cursor from another condominium exactly as one that names nothing', async () => {
    const other = await database.exchange.findFirstOrThrow({
      where: { condominium: { externalId: JARDINS } },
      select: { id: true },
    });

    const foreign = await call(
      'GET',
      `/api/v1/manager/exchanges?cursor=${other.id}`,
      ANA,
      HORIZONTE,
    );
    const missing = await call(
      'GET',
      '/api/v1/manager/exchanges?cursor=0192f3a1-0000-7000-8000-000000000000',
      ANA,
      HORIZONTE,
    );

    expect(foreign.statusCode).toBe(400);
    expect(missing.statusCode).toBe(400);
  });
});

describe('the notice board (F2, RN18, NF07)', () => {
  async function publish(condominium: string, title = 'Obra no hall do bloco A') {
    const response = await call('POST', '/api/v1/manager/notices', ANA, condominium, {
      title,
      body: 'A obra acontece de segunda a sexta, das 9h às 17h.',
    });
    expect(response.statusCode).toBe(201);
    const notice = noticeSchema.parse(response.json());
    createdNoticeIds.push(notice.id);
    return notice;
  }

  const residentSees = async (as: string, condominium: string): Promise<string[]> =>
    noticesListResponseSchema
      .parse((await call('GET', '/api/v1/notices?limit=100', as, condominium)).json())
      .items.map((item) => item.id);

  it('publishes a notice that every resident of the condominium can read, and nobody else', async () => {
    const notice = await publish(JARDINS);

    expect(notice.status).toBe('published');
    expect(notice.authorName).toBe('Ana');

    expect(await residentSees(CLARA, JARDINS)).toContain(notice.id);
    expect(await residentSees(BRUNO, JARDINS)).toContain(notice.id);
    // The same person in the other condominium sees nothing of it (RN18).
    expect(await residentSees(CLARA, HORIZONTE)).not.toContain(notice.id);
  });

  it('does not let the author or the condominium come from the body', async () => {
    const response = await call('POST', '/api/v1/manager/notices', ANA, JARDINS, {
      title: 'Aviso com autor forçado',
      body: 'Corpo do aviso com mais de três caracteres.',
      authorId: '0192f3a1-0000-7000-8000-000000000000',
      condominiumId: 'x',
    });

    expect(response.statusCode).toBe(400);
  });

  it.each([
    ['a title that is too short', { title: 'ab' }],
    ['an empty body', { body: '   ' }],
    ['a title that is only spaces', { title: '     ' }],
  ])('refuses %s', async (_label, overrides) => {
    const response = await call('POST', '/api/v1/manager/notices', ANA, JARDINS, {
      title: 'Aviso válido',
      body: 'Corpo válido do aviso.',
      ...overrides,
    });

    expect(response.statusCode).toBe(400);
  });

  it('edits a notice that is still up, and residents read the new text', async () => {
    const notice = await publish(JARDINS, 'Reunião na terça');

    const edited = await call('PATCH', `/api/v1/manager/notices/${notice.id}`, ANA, JARDINS, {
      title: 'Reunião na quarta',
    });
    expect(edited.statusCode).toBe(200);
    expect(noticeSchema.parse(edited.json()).title).toBe('Reunião na quarta');

    const seen = noticesListResponseSchema.parse(
      (await call('GET', '/api/v1/notices?limit=100', CLARA, JARDINS)).json(),
    );
    expect(seen.items.find((item) => item.id === notice.id)?.title).toBe('Reunião na quarta');
  });

  it('refuses an empty patch', async () => {
    const notice = await publish(JARDINS);
    const response = await call('PATCH', `/api/v1/manager/notices/${notice.id}`, ANA, JARDINS, {});
    expect(response.statusCode).toBe(400);
  });

  it('takes a notice down: residents stop seeing it, the manager still does, and it is final', async () => {
    const notice = await publish(JARDINS, 'Aviso que será retirado');

    const down = await call('POST', `/api/v1/manager/notices/${notice.id}/unpublish`, ANA, JARDINS);
    expect(down.statusCode).toBe(200);
    expect(noticeSchema.parse(down.json()).status).toBe('unpublished');

    expect(await residentSees(CLARA, JARDINS)).not.toContain(notice.id);

    const all = noticesListResponseSchema.parse(
      (await call('GET', '/api/v1/manager/notices?limit=100', ANA, JARDINS)).json(),
    );
    expect(all.items.find((item) => item.id === notice.id)?.status).toBe('unpublished');

    // Final: not twice, and not edited afterwards. A correction is a new notice.
    expect(
      (await call('POST', `/api/v1/manager/notices/${notice.id}/unpublish`, ANA, JARDINS))
        .statusCode,
    ).toBe(409);
    expect(
      (
        await call('PATCH', `/api/v1/manager/notices/${notice.id}`, ANA, JARDINS, {
          title: 'Tentando editar',
        })
      ).statusCode,
    ).toBe(409);
  });

  it('records publishing and unpublishing in the audit log, without the notice’s text (NF07)', async () => {
    const notice = await publish(JARDINS, 'TITULO-QUE-NAO-PODE-IR-PARA-O-LOG');
    await call('POST', `/api/v1/manager/notices/${notice.id}/unpublish`, ANA, JARDINS);

    const entries = await database.auditLog.findMany({
      where: { objectId: notice.id },
      orderBy: { createdAt: 'asc' },
    });

    expect(entries.map((entry) => entry.action)).toEqual([
      'notice_published',
      'notice_unpublished',
    ]);
    expect(entries.every((entry) => entry.objectType === 'notice')).toBe(true);
    expect(entries.every((entry) => entry.actorId !== null)).toBe(true);
    // The log records that it happened and who did it — not what was said.
    expect(JSON.stringify(entries)).not.toContain('TITULO-QUE-NAO-PODE-IR-PARA-O-LOG');
  });

  it('answers 404 to a manager acting on another condominium’s notice', async () => {
    const notice = await publish(JARDINS);

    const response = await call(
      'POST',
      `/api/v1/manager/notices/${notice.id}/unpublish`,
      ANA,
      HORIZONTE,
    );
    expect(response.statusCode).toBe(404);

    // And it is still up where it belongs.
    expect(await residentSees(CLARA, JARDINS)).toContain(notice.id);
  });

  it('shows residents nothing of the manager’s own list, including notices taken down', async () => {
    const response = await call('GET', '/api/v1/manager/notices', CLARA, JARDINS);
    expect(response.statusCode).toBe(403);
  });
});
