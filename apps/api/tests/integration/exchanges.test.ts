import {
  exchangeMessagesResponseSchema,
  exchangeSchema,
  exchangesListResponseSchema,
  listingSchema,
  notificationsListResponseSchema,
  publicResidentSchema,
  scheduleHistoryResponseSchema,
  type Exchange,
} from '@trocas/contract';
import { afterAll, describe, expect, it } from 'vitest';
import {
  actingAs,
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
 * The exchange lifecycle (epics C and D), end to end through the HTTP API: request → accept → schedule →
 * chat → confirm → review, plus the refusals that make the state machine real (docs §11.2, RN06–RN15).
 */
const server = await startTestServer();
const database = testDatabase();
const createdListingIds: string[] = [];
const createdBlockWindowIds: string[] = [];

afterAll(async () => {
  await database.blockWindow.deleteMany({ where: { id: { in: createdBlockWindowIds } } });
  await removeMarketData(database, { listingIds: createdListingIds });
  await server.app.close();
  await server.database.$disconnect();
  await database.$disconnect();
});

type Json = Record<string, unknown>;

async function call(method: 'GET' | 'POST' | 'PATCH', url: string, as: string, payload?: Json) {
  return server.app.inject({
    method,
    url,
    headers: actingAs(as, JARDINS),
    ...(payload === undefined ? {} : { payload }),
  });
}

async function publish(as: string, overrides: Json = {}) {
  const response = await server.app.inject({
    method: 'POST',
    url: '/api/v1/listings',
    headers: actingAs(as, JARDINS),
    payload: {
      kind: 'offer',
      categoryId: await someCategoryId(database),
      title: 'Marcenaria e pequenos reparos',
      description: 'Conserto portas, gavetas e monto móveis. Levo as minhas ferramentas.',
      ...overrides,
    },
  });
  const listing = listingSchema.parse(response.json());
  createdListingIds.push(listing.id);
  return listing;
}

async function request(as: string, listingId: string): Promise<Exchange> {
  const response = await call('POST', '/api/v1/exchanges', as, { listingId });
  expect(response.statusCode).toBe(201);
  return exchangeSchema.parse(response.json());
}

async function act(
  as: string,
  exchangeId: string,
  action: string,
  payload?: Json,
): Promise<{ status: number; exchange?: Exchange; error?: string }> {
  const response = await call('POST', `/api/v1/exchanges/${exchangeId}/${action}`, as, payload);
  if (response.statusCode >= 400) {
    return { status: response.statusCode, error: response.json<{ error: string }>().error };
  }
  return { status: response.statusCode, exchange: exchangeSchema.parse(response.json()) };
}

const tomorrow = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

const enabled = (exchange: Exchange): string[] =>
  Object.entries(exchange.allowed)
    .filter(([, value]) => value)
    .map(([key]) => key)
    .sort();

describe('the whole journey: request, accept, schedule, chat, confirm, review', () => {
  it('goes from a request to two reviews and an established reputation signal', async () => {
    const listing = await publish(JOAO);

    // Clara asks for the service Seu João offers (F04, C1).
    expect(
      listingSchema.parse((await call('GET', `/api/v1/listings/${listing.id}`, CLARA)).json())
        .canRequest,
    ).toBe(true);

    const opened = await request(CLARA, listing.id);
    expect(opened.status).toBe('requested');
    expect(opened.myRole).toBe('requester');
    expect(opened.counterpart.displayName).toContain('Joao');
    // Clara can withdraw or talk; she cannot answer her own request.
    expect(enabled(opened)).toEqual(['cancel', 'message']);

    // Seu João sees the same exchange from his side, and is the one who answers.
    const asJoao = exchangeSchema.parse(
      (await call('GET', `/api/v1/exchanges/${opened.id}`, JOAO)).json(),
    );
    expect(asJoao.myRole).toBe('provider');
    expect(enabled(asJoao)).toEqual(['accept', 'decline', 'message']);

    // The chat (C3, RN09): both can write, a neighbour cannot even see it.
    const sent = await call('POST', `/api/v1/exchanges/${opened.id}/messages`, CLARA, {
      body: 'Oi, Seu João! A porta do meu armário não fecha direito.',
    });
    expect(sent.statusCode).toBe(201);
    await call('POST', `/api/v1/exchanges/${opened.id}/messages`, JOAO, {
      body: 'Claro, passo aí amanhã.',
    });

    const asClaraChat = exchangeMessagesResponseSchema.parse(
      (await call('GET', `/api/v1/exchanges/${opened.id}/messages`, CLARA)).json(),
    );
    expect(asClaraChat.items.map((m) => m.mine)).toEqual([true, false]);
    expect(asClaraChat.items[0]?.body).toContain('porta do meu armário');

    const asJoaoChat = exchangeMessagesResponseSchema.parse(
      (await call('GET', `/api/v1/exchanges/${opened.id}/messages`, JOAO)).json(),
    );
    expect(asJoaoChat.items.map((m) => m.mine)).toEqual([false, true]);

    expect((await call('GET', `/api/v1/exchanges/${opened.id}/messages`, BRUNO)).statusCode).toBe(
      404,
    );

    // A date cannot be set before the exchange is accepted.
    expect(
      (await act(CLARA, opened.id, 'schedule', { scheduledFor: tomorrow(), place: 'Hall' })).status,
    ).toBe(409);

    // Only the author answers: Clara cannot accept her own request.
    expect((await act(CLARA, opened.id, 'accept')).status).toBe(403);

    const accepted = await act(JOAO, opened.id, 'accept');
    expect(accepted.exchange?.status).toBe('accepted');
    // And not twice.
    expect((await act(JOAO, opened.id, 'accept')).status).toBe(409);

    // The date has to be in the future.
    expect(
      (
        await act(CLARA, opened.id, 'schedule', {
          scheduledFor: new Date(Date.now() - 60_000).toISOString(),
          place: 'Hall',
        })
      ).status,
    ).toBe(422);

    const scheduled = await act(CLARA, opened.id, 'schedule', {
      scheduledFor: tomorrow(),
      place: 'Apartamento da Clara',
    });
    expect(scheduled.exchange?.status).toBe('scheduled');
    expect(scheduled.exchange?.place).toBe('Apartamento da Clara');
    expect(enabled(scheduled.exchange as Exchange)).toEqual([
      'cancel',
      'confirm',
      'message',
      'schedule',
    ]);

    // Not reviewable before it is completed (RN13).
    expect((await act(CLARA, opened.id, 'review', { score: 5 })).status).toBe(409);

    // RN11: the first confirmation is not enough.
    const firstConfirm = await act(CLARA, opened.id, 'confirm');
    expect(firstConfirm.exchange?.status).toBe('awaiting_confirmation');
    expect(firstConfirm.exchange?.myConfirmed).toBe(true);
    expect(firstConfirm.exchange?.theirConfirmed).toBe(false);
    expect((await act(CLARA, opened.id, 'confirm')).status).toBe(409);
    // RN10: once someone has confirmed it can no longer be cancelled.
    expect((await act(JOAO, opened.id, 'cancel', { reason: 'Mudei de ideia' })).status).toBe(409);

    const completed = await act(JOAO, opened.id, 'confirm');
    expect(completed.exchange?.status).toBe('completed');
    expect(completed.exchange?.completedAt).not.toBeNull();
    expect(enabled(completed.exchange as Exchange)).toEqual(['message', 'review']);

    // D2. A score outside 1 to 5 is refused; a valid review is accepted once.
    expect((await act(CLARA, opened.id, 'review', { score: 6 })).status).toBe(400);
    expect((await act(CLARA, opened.id, 'review', { score: 0 })).status).toBe(400);

    const reviewed = await act(CLARA, opened.id, 'review', {
      score: 5,
      comment: 'Resolveu na hora e foi muito gentil.',
    });
    expect(reviewed.exchange?.myReview).toEqual({
      score: 5,
      comment: 'Resolveu na hora e foi muito gentil.',
    });
    expect((await act(CLARA, opened.id, 'review', { score: 1 })).status).toBe(409);

    // RN15: the review is of the other person and there is no field to aim it at oneself.
    expect((await act(JOAO, opened.id, 'review', { score: 4, subjectId: 'anything' })).status).toBe(
      400,
    );
    expect((await act(JOAO, opened.id, 'review', { score: 4 })).status).toBe(200);

    // D3. Seu João's public profile now carries the review, and the completed exchange is counted.
    const profile = publicResidentSchema.parse(
      (
        await call('GET', `/api/v1/residents/${await userIdIn(database, JARDINS, JOAO)}`, BRUNO)
      ).json(),
    );
    expect(profile.reputation).toEqual({ average: 5, total: 1, state: 'forming' });
    expect(profile.completedExchanges).toBeGreaterThanOrEqual(1);

    // F03: the rating filter narrows the board to authors at or above it.
    const topRated = await call('GET', '/api/v1/listings?limit=100&minRating=5', BRUNO);
    expect(topRated.json<{ items: { id: string }[] }>().items.map((item) => item.id)).toContain(
      listing.id,
    );
    // Only Seu João has a five-star average in this database, so nobody else passes the filter.
    expect(
      topRated
        .json<{ items: { author: { displayName: string } }[] }>()
        .items.every((item) => item.author.displayName.includes('Joao')),
    ).toBe(true);

    // C6. It shows up under the "completed" group, and not under "in progress".
    const completedGroup = exchangesListResponseSchema.parse(
      (await call('GET', '/api/v1/exchanges?group=completed&limit=100', CLARA)).json(),
    );
    expect(completedGroup.items.map((item) => item.id)).toContain(opened.id);
    const inProgress = exchangesListResponseSchema.parse(
      (await call('GET', '/api/v1/exchanges?group=in_progress&limit=100', CLARA)).json(),
    );
    expect(inProgress.items.map((item) => item.id)).not.toContain(opened.id);
  });
});

describe('refusing and cancelling (C2, C5, RN10)', () => {
  it('lets the author decline with a reason the requester can read', async () => {
    const listing = await publish(JOAO, { title: 'Marcenaria só aos sábados' });
    const opened = await request(BRUNO, listing.id);

    // The reason is mandatory.
    expect((await act(JOAO, opened.id, 'decline')).status).toBe(400);
    expect((await act(JOAO, opened.id, 'decline', { reason: ' ' })).status).toBe(400);

    const declined = await act(JOAO, opened.id, 'decline', {
      reason: 'Só atendo aos sábados e já estou com a agenda cheia.',
    });
    expect(declined.exchange?.status).toBe('declined');

    const asBruno = exchangeSchema.parse(
      (await call('GET', `/api/v1/exchanges/${opened.id}`, BRUNO)).json(),
    );
    expect(asBruno.closure).toMatchObject({
      reason: 'Só atendo aos sábados e já estou com a agenda cheia.',
      byMe: false,
    });
    expect(enabled(asBruno)).toEqual([]);

    // A refused exchange is a closed conversation.
    expect(
      (await call('POST', `/api/v1/exchanges/${opened.id}/messages`, BRUNO, { body: 'Por favor?' }))
        .statusCode,
    ).toBe(409);
    expect((await act(JOAO, opened.id, 'accept')).status).toBe(409);
  });

  it('lets the requester withdraw with a reason, and not the author (who declines instead)', async () => {
    const listing = await publish(JOAO, { title: 'Reparos em móveis de madeira' });
    const opened = await request(CLARA, listing.id);

    // The listing's author answers a request with decline; cancelling it is for the other side.
    expect((await act(JOAO, opened.id, 'cancel', { reason: 'Prefiro cancelar' })).status).toBe(403);

    expect((await act(CLARA, opened.id, 'cancel')).status).toBe(400);
    const cancelled = await act(CLARA, opened.id, 'cancel', {
      reason: 'Resolvi por conta própria.',
    });
    expect(cancelled.exchange?.status).toBe('cancelled');
    expect(cancelled.exchange?.closure?.byMe).toBe(true);

    const asJoao = exchangeSchema.parse(
      (await call('GET', `/api/v1/exchanges/${opened.id}`, JOAO)).json(),
    );
    expect(asJoao.closure).toMatchObject({ reason: 'Resolvi por conta própria.', byMe: false });

    expect((await act(CLARA, opened.id, 'cancel', { reason: 'De novo' })).status).toBe(409);
  });

  it('lets either side cancel an accepted exchange', async () => {
    const listing = await publish(JOAO, { title: 'Pequenos reparos de marcenaria' });
    const opened = await request(CLARA, listing.id);
    await act(JOAO, opened.id, 'accept');

    const cancelled = await act(JOAO, opened.id, 'cancel', { reason: 'Estou viajando.' });
    expect(cancelled.exchange?.status).toBe('cancelled');
  });
});

describe('who can open an exchange (RN06, RN07, RN12)', () => {
  it('refuses a request on your own listing', async () => {
    const listing = await publish(JOAO, { title: 'Meu próprio anúncio de reparos' });

    const response = await call('POST', '/api/v1/exchanges', JOAO, { listingId: listing.id });
    expect(response.statusCode).toBe(422);
  });

  it('refuses a second open exchange on the same listing', async () => {
    const listing = await publish(JOAO, { title: 'Anúncio para pedido duplicado' });
    await request(CLARA, listing.id);

    const again = await call('POST', '/api/v1/exchanges', CLARA, { listingId: listing.id });
    expect(again.statusCode).toBe(409);

    // And the listing no longer offers the button to the same person.
    const seen = listingSchema.parse(
      (await call('GET', `/api/v1/listings/${listing.id}`, CLARA)).json(),
    );
    expect(seen.canRequest).toBe(false);
  });

  it('refuses a request on a closed listing, and leaves open exchanges alone', async () => {
    const listing = await publish(JOAO, { title: 'Anúncio que será encerrado' });
    const opened = await request(CLARA, listing.id);

    await call('POST', `/api/v1/listings/${listing.id}/close`, JOAO);

    const late = await call('POST', '/api/v1/exchanges', BRUNO, { listingId: listing.id });
    expect(late.statusCode).toBe(422);

    // RN06: the exchange that was already open still runs its course.
    expect((await act(JOAO, opened.id, 'accept')).exchange?.status).toBe('accepted');
  });

  it('answers 404 for a listing that belongs to another condominium', async () => {
    const listing = await publish(JOAO, { title: 'Anúncio só do Jardins do Sol' });

    const response = await server.app.inject({
      method: 'POST',
      url: '/api/v1/exchanges',
      headers: actingAs(CLARA, HORIZONTE),
      payload: { listingId: listing.id },
    });
    expect(response.statusCode).toBe(404);
  });

  it('refuses the body fields that would name the other person or the tenant', async () => {
    const listing = await publish(JOAO, { title: 'Anúncio para corpo inválido' });

    const response = await call('POST', '/api/v1/exchanges', CLARA, {
      listingId: listing.id,
      providerId: await userIdIn(database, JARDINS, BRUNO),
    });
    expect(response.statusCode).toBe(400);
  });

  it('refuses new exchanges during a block window (RN12)', async () => {
    const listing = await publish(JOAO, { title: 'Anúncio durante o bloqueio' });
    const condominium = await database.condominium.findUniqueOrThrow({
      where: { externalId: JARDINS },
      select: { id: true },
    });
    const window = await database.blockWindow.create({
      data: {
        condominiumId: condominium.id,
        createdById: await userIdIn(database, JARDINS, 'usr_ana'),
        startsAt: new Date(Date.now() - 60_000),
        endsAt: new Date(Date.now() + 60 * 60_000),
        reason: 'Obra na fachada',
      },
    });
    createdBlockWindowIds.push(window.id);

    const response = await call('POST', '/api/v1/exchanges', CLARA, { listingId: listing.id });
    expect(response.statusCode).toBe(422);

    await database.blockWindow.delete({ where: { id: window.id } });
    const afterwards = await call('POST', '/api/v1/exchanges', CLARA, { listingId: listing.id });
    expect(afterwards.statusCode).toBe(201);
  });
});

describe('a request for help ("preciso de") reverses the roles', () => {
  it('makes the helper the provider, and the listing author the one who answers', async () => {
    const need = await publish(CLARA, {
      kind: 'request',
      title: 'Preciso de ajuda para montar uma estante',
    });

    const opened = await request(BRUNO, need.id);
    // Bruno is offering help, so he is the provider; Clara, who asked, is the requester.
    expect(opened.myRole).toBe('provider');
    expect(enabled(opened)).toEqual(['cancel', 'message']);

    const asClara = exchangeSchema.parse(
      (await call('GET', `/api/v1/exchanges/${opened.id}`, CLARA)).json(),
    );
    expect(asClara.myRole).toBe('requester');
    expect(enabled(asClara)).toEqual(['accept', 'decline', 'message']);
    expect((await act(CLARA, opened.id, 'accept')).exchange?.status).toBe('accepted');
  });
});

describe('the list of my exchanges (C6)', () => {
  it('contains only exchanges the caller takes part in', async () => {
    const listing = await publish(JOAO, { title: 'Anúncio para a lista de trocas' });
    const opened = await request(CLARA, listing.id);

    const mine = exchangesListResponseSchema.parse(
      (await call('GET', '/api/v1/exchanges?limit=100', CLARA)).json(),
    );
    expect(mine.items.map((item) => item.id)).toContain(opened.id);

    const brunos = exchangesListResponseSchema.parse(
      (await call('GET', '/api/v1/exchanges?limit=100', BRUNO)).json(),
    );
    expect(brunos.items.map((item) => item.id)).not.toContain(opened.id);
  });

  it('refuses an unknown group', async () => {
    const response = await call('GET', '/api/v1/exchanges?group=everything', CLARA);
    expect(response.statusCode).toBe(400);
  });

  it('never shows the other person’s contact details (RN24)', async () => {
    const response = await call('GET', '/api/v1/exchanges?limit=100', CLARA);
    for (const forbidden of ['email', 'fullName', 'externalUserId', 'condominiumId']) {
      expect(response.body).not.toContain(forbidden);
    }
  });
});

describe('the scheduling history (C7)', () => {
  it('records every date and place, with who set it and when, for both participants', async () => {
    const listing = await publish(JOAO, { title: 'Conserto de torneira' });
    const opened = await request(CLARA, listing.id);
    expect((await act(JOAO, opened.id, 'accept')).status).toBe(200);

    const history = async (as: string) => {
      const response = await call('GET', `/api/v1/exchanges/${opened.id}/schedule-history`, as);
      return { status: response.statusCode, body: response.body };
    };
    const lines = async (as: string) =>
      scheduleHistoryResponseSchema.parse(JSON.parse((await history(as)).body)).items;

    // Nothing agreed yet.
    expect(await lines(CLARA)).toEqual([]);

    const first = tomorrow();
    expect(
      (await act(CLARA, opened.id, 'schedule', { scheduledFor: first, place: 'Hall' })).status,
    ).toBe(200);

    // Saving the same date and place again changes nothing and records nothing.
    expect(
      (await act(CLARA, opened.id, 'schedule', { scheduledFor: first, place: 'Hall' })).status,
    ).toBe(200);
    expect(await lines(CLARA)).toHaveLength(1);

    const later = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const moved = await act(JOAO, opened.id, 'schedule', { scheduledFor: later, place: 'Garagem' });
    expect(moved.exchange?.place).toBe('Garagem');

    const asClara = await lines(CLARA);
    expect(asClara).toHaveLength(2);
    expect(asClara[0]).toMatchObject({
      previousScheduledFor: null,
      previousPlace: null,
      place: 'Hall',
      byMe: true,
    });
    expect(asClara[1]).toMatchObject({
      previousScheduledFor: first,
      previousPlace: 'Hall',
      scheduledFor: later,
      place: 'Garagem',
      byMe: false,
    });
    expect(asClara[1]?.authorName).toContain('Joao');

    // Seu João reads the same lines from his side.
    expect((await lines(JOAO)).map((line) => line.byMe)).toEqual([false, true]);

    // A neighbour does not learn the exchange exists (RN09).
    expect((await history(BRUNO)).status).toBe(404);

    // The change is news to Clara: she gets an alert; the first scheduling sent none to Seu João.
    const alerts = async (as: string) =>
      notificationsListResponseSchema
        .parse((await call('GET', '/api/v1/notifications?limit=100', as)).json())
        .items.filter(
          (item) => item.exchangeId === opened.id && item.kind === 'exchange_rescheduled',
        );
    expect(await alerts(CLARA)).toHaveLength(1);
    expect(await alerts(JOAO)).toHaveLength(0);
  });
});
