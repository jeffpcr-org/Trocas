import {
  noticeSchema,
  notificationSchema,
  notificationsListResponseSchema,
  unreadCountResponseSchema,
} from '@trocas/contract';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  actingAs,
  ANA,
  CLARA,
  JARDINS,
  JOAO,
  removeMarketData,
  someCategoryId,
  startTestServer,
  testDatabase,
  userIdIn,
} from './helpers.js';

/**
 * In-app notifications (epic E, F09): each change to an exchange, each chat message and each new
 * notice tells the right person, and only them — and never copies the content it points at.
 */
const server = await startTestServer();
const database = testDatabase();

const SECRET_MESSAGE = 'CONTEUDO-PRIVADO-DO-CHAT';
let listingId = '';
let exchangeId = '';
const noticeIds: string[] = [];

beforeAll(async () => {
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
      title: 'Fixture: conserto de bicicleta',
      description: 'Anúncio criado pelo teste de notificações e removido ao final.',
      status: 'active',
    },
    select: { id: true },
  });
  listingId = listing.id;
});

afterAll(async () => {
  await removeMarketData(database, { listingIds: [listingId], noticeIds });
  await server.app.close();
  await server.database.$disconnect();
  await database.$disconnect();
});

async function call(method: 'GET' | 'POST', url: string, as: string, payload?: object) {
  return server.app.inject({
    method,
    url,
    headers: actingAs(as, JARDINS),
    ...(payload === undefined ? {} : { payload }),
  });
}

async function notificationsOf(as: string) {
  const response = await call('GET', '/api/v1/notifications?limit=100', as);
  expect(response.statusCode).toBe(200);
  return { page: notificationsListResponseSchema.parse(response.json()), body: response.body };
}

async function displayName(externalUserId: string) {
  const user = await database.user.findFirstOrThrow({
    where: { externalUserId, condominium: { externalId: JARDINS } },
    select: { displayName: true },
  });
  return user.displayName;
}

describe('an exchange tells the other person what happened (F09)', () => {
  it('tells the listing’s author someone wants to trade', async () => {
    const created = await call('POST', '/api/v1/exchanges', CLARA, { listingId });
    expect(created.statusCode).toBe(201);
    exchangeId = created.json<{ id: string }>().id;

    const { page } = await notificationsOf(JOAO);
    const mine = page.items.find(
      (item) => item.exchangeId === exchangeId && item.kind === 'exchange_requested',
    );
    expect(mine?.read).toBe(false);
    expect(mine?.subject).toBe('Fixture: conserto de bicicleta');
    expect(mine?.actorName).toBe(await displayName(CLARA));
  });

  it('does not tell the person who acted', async () => {
    const { page } = await notificationsOf(CLARA);
    expect(page.items.some((item) => item.kind === 'exchange_requested')).toBe(false);
  });

  it('tells the requester the exchange was accepted', async () => {
    expect((await call('POST', `/api/v1/exchanges/${exchangeId}/accept`, JOAO)).statusCode).toBe(
      200,
    );

    const { page } = await notificationsOf(CLARA);
    expect(
      page.items.some(
        (item) => item.exchangeId === exchangeId && item.kind === 'exchange_accepted',
      ),
    ).toBe(true);
  });

  it('gathers a run of messages into one unread notification, without the text', async () => {
    for (const body of [SECRET_MESSAGE, 'Outra mensagem na mesma conversa.']) {
      const sent = await call('POST', `/api/v1/exchanges/${exchangeId}/messages`, CLARA, { body });
      expect(sent.statusCode).toBe(201);
    }

    const { page, body } = await notificationsOf(JOAO);
    const messages = page.items.filter(
      (item) => item.exchangeId === exchangeId && item.kind === 'message_received',
    );
    expect(messages).toHaveLength(1);
    expect(body).not.toContain(SECRET_MESSAGE);
  });
});

describe('a notification belongs to the person it was written for', () => {
  it('lets them mark it as read, and counts what is left', async () => {
    const { page } = await notificationsOf(JOAO);
    const target = page.items.find((item) => item.exchangeId === exchangeId && !item.read);
    expect(target).toBeDefined();

    const before = unreadCountResponseSchema.parse(
      (await call('GET', '/api/v1/notifications/unread-count', JOAO)).json(),
    ).count;

    const response = await call('POST', `/api/v1/notifications/${target?.id ?? ''}/read`, JOAO);
    expect(response.statusCode).toBe(200);
    expect(notificationSchema.parse(response.json()).read).toBe(true);

    const after = unreadCountResponseSchema.parse(
      (await call('GET', '/api/v1/notifications/unread-count', JOAO)).json(),
    ).count;
    expect(after).toBe(before - 1);
  });

  it('answers 404 to anyone else, even a participant of the same exchange', async () => {
    const { page } = await notificationsOf(JOAO);
    const target = page.items.find((item) => item.exchangeId === exchangeId);

    const response = await call('POST', `/api/v1/notifications/${target?.id ?? ''}/read`, CLARA);
    expect(response.statusCode).toBe(404);
  });

  it('marks everything as read at once', async () => {
    expect((await call('POST', '/api/v1/notifications/read-all', JOAO)).statusCode).toBe(200);

    const count = unreadCountResponseSchema.parse(
      (await call('GET', '/api/v1/notifications/unread-count', JOAO)).json(),
    ).count;
    expect(count).toBe(0);
  });
});

describe('a new notice reaches the residents (F09)', () => {
  it('tells every resident but the manager who published it', async () => {
    const response = await call('POST', '/api/v1/manager/notices', ANA, {
      title: 'Fixture: limpeza da caixa d’água',
      body: 'A água será interrompida no sábado das 8h às 12h.',
    });
    expect(response.statusCode).toBe(201);
    const notice = noticeSchema.parse(response.json());
    noticeIds.push(notice.id);

    const clara = await notificationsOf(CLARA);
    const forClara = clara.page.items.find((item) => item.noticeId === notice.id);
    expect(forClara?.kind).toBe('notice_published');
    expect(forClara?.subject).toBe('Fixture: limpeza da caixa d’água');

    const ana = await notificationsOf(ANA);
    expect(ana.page.items.some((item) => item.noticeId === notice.id)).toBe(false);
  });

  it('stops showing the title once the notice is taken down', async () => {
    const noticeId = noticeIds[0] ?? '';
    expect(
      (await call('POST', `/api/v1/manager/notices/${noticeId}/unpublish`, ANA)).statusCode,
    ).toBe(200);

    const { page } = await notificationsOf(CLARA);
    const gone = page.items.find(
      (item) => item.kind === 'notice_published' && item.noticeId === null,
    );
    expect(gone?.subject ?? null).toBeNull();
    expect(page.items.some((item) => item.noticeId === noticeId)).toBe(false);
  });
});
