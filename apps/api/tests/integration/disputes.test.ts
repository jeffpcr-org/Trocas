import {
  disputeSchema,
  exchangeDisputesResponseSchema,
  exchangeMessagesResponseSchema,
  managedDisputeSchema,
  managedDisputesResponseSchema,
} from '@trocas/contract';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
 * Disputes (epic G, F14): a participant opens one, the manager reads the case and, only from inside it,
 * the chat — audited — and records a decision both participants see (RN09, RN20, NF07).
 */
const server = await startTestServer();
const database = testDatabase();

const CHAT_TEXT = 'MENSAGEM-PRIVADA-DO-CHAT';
let listingId = '';
let requestedExchangeId = '';
let completedExchangeId = '';
let disputeId = '';

beforeAll(async () => {
  const condominium = await database.condominium.findUniqueOrThrow({
    where: { externalId: JARDINS },
    select: { id: true },
  });
  const clara = await userIdIn(database, JARDINS, CLARA);
  const joao = await userIdIn(database, JARDINS, JOAO);

  const listing = await database.listing.create({
    data: {
      condominiumId: condominium.id,
      authorId: joao,
      categoryId: await someCategoryId(database),
      kind: 'offer',
      title: 'Fixture: pintura de parede',
      description: 'Anúncio criado pelo teste de disputas e removido ao final.',
      status: 'active',
    },
    select: { id: true },
  });
  listingId = listing.id;

  const requested = await database.exchange.create({
    data: {
      condominiumId: condominium.id,
      listingId,
      requesterId: clara,
      providerId: joao,
      status: 'requested',
    },
    select: { id: true },
  });
  requestedExchangeId = requested.id;

  const now = new Date();
  const completed = await database.exchange.create({
    data: {
      condominiumId: condominium.id,
      listingId,
      requesterId: clara,
      providerId: joao,
      status: 'completed',
      scheduledFor: new Date(now.getTime() - 60_000),
      place: 'Hall',
      requesterConfirmedAt: now,
      providerConfirmedAt: now,
      completedAt: now,
    },
    select: { id: true },
  });
  completedExchangeId = completed.id;

  await database.exchangeMessage.create({
    data: {
      condominiumId: condominium.id,
      exchangeId: completedExchangeId,
      authorId: joao,
      body: CHAT_TEXT,
    },
  });
});

afterAll(async () => {
  await removeMarketData(database, { listingIds: [listingId] });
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

const REASON = 'O serviço foi marcado como feito, mas a parede ficou sem pintar.';

describe('a participant opens a dispute (G2, RN20)', () => {
  it('is refused before the exchange was accepted', async () => {
    const response = await call(
      'POST',
      `/api/v1/exchanges/${requestedExchangeId}/disputes`,
      CLARA,
      {
        reason: REASON,
      },
    );
    expect(response.statusCode).toBe(422);
  });

  it('requires a reason that says something', async () => {
    const response = await call(
      'POST',
      `/api/v1/exchanges/${completedExchangeId}/disputes`,
      CLARA,
      {
        reason: 'ruim',
      },
    );
    expect(response.statusCode).toBe(400);
  });

  it('opens one about a completed exchange', async () => {
    const response = await call(
      'POST',
      `/api/v1/exchanges/${completedExchangeId}/disputes`,
      CLARA,
      {
        reason: REASON,
      },
    );
    expect(response.statusCode).toBe(201);

    const dispute = disputeSchema.parse(response.json());
    expect(dispute.status).toBe('open');
    expect(dispute.openedByMe).toBe(true);
    expect(dispute.resolution).toBeNull();
    disputeId = dispute.id;
  });

  it('shows it to the other participant too', async () => {
    const response = await call('GET', `/api/v1/exchanges/${completedExchangeId}/disputes`, JOAO);
    expect(response.statusCode).toBe(200);

    const { items } = exchangeDisputesResponseSchema.parse(response.json());
    expect(items.map((item) => item.id)).toEqual([disputeId]);
    expect(items[0]?.openedByMe).toBe(false);
  });

  it('allows only one pending dispute per exchange', async () => {
    const response = await call('POST', `/api/v1/exchanges/${completedExchangeId}/disputes`, JOAO, {
      reason: 'Eu também quero registrar uma reclamação sobre esta troca.',
    });
    expect(response.statusCode).toBe(409);
  });

  it('answers 404 to a neighbour who is not a participant (RN09)', async () => {
    const response = await call('GET', `/api/v1/exchanges/${completedExchangeId}/disputes`, BRUNO);
    expect(response.statusCode).toBe(404);
  });
});

describe('the manager handles it (G3)', () => {
  it('lists it among the pending disputes, without the chat', async () => {
    const response = await call('GET', '/api/v1/manager/disputes?status=pending&limit=100', ANA);
    expect(response.statusCode).toBe(200);

    const page = managedDisputesResponseSchema.parse(response.json());
    const found = page.items.find((item) => item.id === disputeId);
    expect(found?.reason).toBe(REASON);
    expect(found?.exchange.id).toBe(completedExchangeId);
    expect(response.body).not.toContain(CHAT_TEXT);
  });

  it('shows the case without the chat', async () => {
    const response = await call('GET', `/api/v1/manager/disputes/${disputeId}`, ANA);
    expect(response.statusCode).toBe(200);
    expect(managedDisputeSchema.parse(response.json()).openedBy.displayName).toBeTruthy();
    expect(response.body).not.toContain(CHAT_TEXT);
  });

  it('refuses the chat to a resident, even a participant', async () => {
    const response = await call('GET', `/api/v1/manager/disputes/${disputeId}/messages`, CLARA);
    expect(response.statusCode).toBe(403);
  });

  it('lets the manager read the chat from inside the dispute, audited, and starts the mediation', async () => {
    const response = await call('GET', `/api/v1/manager/disputes/${disputeId}/messages`, ANA);
    expect(response.statusCode).toBe(200);

    const { items } = exchangeMessagesResponseSchema.parse(response.json());
    expect(items.map((item) => item.body)).toContain(CHAT_TEXT);

    const entries = await database.auditLog.findMany({ where: { objectId: disputeId } });
    expect(entries.map((entry) => entry.action)).toEqual(['dispute_chat_accessed']);
    // The log records that the chat was read and by whom, never what it said.
    expect(JSON.stringify(entries)).not.toContain(CHAT_TEXT);

    const detail = managedDisputeSchema.parse(
      (await call('GET', `/api/v1/manager/disputes/${disputeId}`, ANA)).json(),
    );
    expect(detail.status).toBe('in_mediation');
  });

  it('answers 404 to the manager of another condominium', async () => {
    const response = await call(
      'GET',
      `/api/v1/manager/disputes/${disputeId}`,
      ANA,
      undefined,
      HORIZONTE,
    );
    expect(response.statusCode).toBe(404);
  });

  it('records the decision, audited, and both participants read it', async () => {
    const decision = 'Ouvidas as partes, o serviço será refeito no sábado pelo prestador.';
    const response = await call('POST', `/api/v1/manager/disputes/${disputeId}/resolve`, ANA, {
      resolution: decision,
    });
    expect(response.statusCode).toBe(200);

    const resolved = managedDisputeSchema.parse(response.json());
    expect(resolved.status).toBe('resolved');
    expect(resolved.resolution).toBe(decision);
    expect(resolved.resolvedByName).toBeTruthy();

    const actions = (
      await database.auditLog.findMany({
        where: { objectId: disputeId },
        orderBy: { createdAt: 'asc' },
      })
    ).map((entry) => entry.action);
    expect(actions).toEqual(['dispute_chat_accessed', 'dispute_resolved']);

    for (const participant of [CLARA, JOAO]) {
      const { items } = exchangeDisputesResponseSchema.parse(
        (
          await call('GET', `/api/v1/exchanges/${completedExchangeId}/disputes`, participant)
        ).json(),
      );
      expect(items[0]?.status).toBe('resolved');
      expect(items[0]?.resolution).toBe(decision);
    }
  });

  it('refuses a second decision and closes the chat to the manager', async () => {
    const again = await call('POST', `/api/v1/manager/disputes/${disputeId}/resolve`, ANA, {
      resolution: 'Tentando mudar a decisão já registrada.',
    });
    expect(again.statusCode).toBe(409);

    const chat = await call('GET', `/api/v1/manager/disputes/${disputeId}/messages`, ANA);
    expect(chat.statusCode).toBe(409);
  });

  it('lets a participant open a new dispute once the previous one is resolved', async () => {
    const response = await call('POST', `/api/v1/exchanges/${completedExchangeId}/disputes`, JOAO, {
      reason: 'O serviço refeito no sábado também ficou incompleto.',
    });
    expect(response.statusCode).toBe(201);
  });
});
