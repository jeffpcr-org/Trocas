import { engagementReportResponseSchema } from '@trocas/contract';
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
 * The engagement report (epic H, F15): counts per unit and month, in Brasília time, with every unit
 * present — and never the words of a review (RN21).
 *
 * The fixtures are dated March 2020, a month no other suite writes to, so the counts are exact even
 * while other suites run.
 */
const server = await startTestServer();
const database = testDatabase();

const SECRET_REVIEW = 'TEXTO-PRIVADO-DA-AVALIACAO';
let listingId = '';
let joaoUnit = '';
let claraUnit = '';

beforeAll(async () => {
  const condominium = await database.condominium.findUniqueOrThrow({
    where: { externalId: JARDINS },
    select: { id: true },
  });
  const joao = await userIdIn(database, JARDINS, JOAO);
  const clara = await userIdIn(database, JARDINS, CLARA);
  const people = await database.user.findMany({
    where: { id: { in: [joao, clara] } },
    select: { id: true, unitId: true },
  });
  joaoUnit = people.find((person) => person.id === joao)?.unitId ?? '';
  claraUnit = people.find((person) => person.id === clara)?.unitId ?? '';

  // 31 March 2020 at 23:30 in Brasília is already 1 April in UTC: it must still count for March.
  const lateOnTheLastDay = new Date('2020-04-01T02:30:00Z');
  const listing = await database.listing.create({
    data: {
      condominiumId: condominium.id,
      authorId: joao,
      categoryId: await someCategoryId(database),
      kind: 'offer',
      title: 'Fixture: relatório de engajamento',
      description: 'Anúncio criado pelo teste do relatório e removido ao final.',
      status: 'closed',
      createdAt: lateOnTheLastDay,
    },
    select: { id: true },
  });
  listingId = listing.id;

  // A draft is not a published listing.
  await database.listing.create({
    data: {
      condominiumId: condominium.id,
      authorId: joao,
      categoryId: await someCategoryId(database),
      kind: 'offer',
      title: 'Fixture: rascunho do relatório',
      description: 'Rascunho criado pelo teste do relatório e removido ao final.',
      status: 'draft',
      createdAt: new Date('2020-03-10T12:00:00Z'),
    },
  });

  const completedAt = new Date('2020-03-20T15:00:00Z');
  const exchange = await database.exchange.create({
    data: {
      condominiumId: condominium.id,
      listingId,
      requesterId: clara,
      providerId: joao,
      status: 'completed',
      requesterConfirmedAt: completedAt,
      providerConfirmedAt: completedAt,
      completedAt,
      createdAt: new Date('2020-03-15T12:00:00Z'),
    },
    select: { id: true },
  });
  await database.review.create({
    data: {
      condominiumId: condominium.id,
      exchangeId: exchange.id,
      authorId: clara,
      subjectId: joao,
      score: 5,
      comment: SECRET_REVIEW,
      editableUntil: new Date('2020-03-22T15:00:00Z'),
      createdAt: new Date('2020-03-21T15:00:00Z'),
    },
  });
});

afterAll(async () => {
  const drafts = await database.listing.findMany({
    where: { title: 'Fixture: rascunho do relatório' },
    select: { id: true },
  });
  await removeMarketData(database, { listingIds: [listingId, ...drafts.map((draft) => draft.id)] });
  await server.app.close();
  await server.database.$disconnect();
  await database.$disconnect();
});

async function report(query: string, as = ANA) {
  return server.app.inject({
    method: 'GET',
    url: `/api/v1/manager/reports/engagement?limit=100&${query}`,
    headers: actingAs(as, JARDINS),
  });
}

describe('the engagement report', () => {
  it('counts per unit and month, in Brasília time', async () => {
    const response = await report('from=2020-02&to=2020-04');
    expect(response.statusCode).toBe(200);
    const body = engagementReportResponseSchema.parse(response.json());

    expect(body.from).toBe('2020-02');
    expect(body.to).toBe('2020-04');

    const joao = body.items.find((item) => item.id === joaoUnit);
    const clara = body.items.find((item) => item.id === claraUnit);
    expect(joao?.months.map((row) => row.month)).toEqual(['2020-02', '2020-03', '2020-04']);

    const joaoMarch = joao?.months[1];
    const claraMarch = clara?.months[1];
    if (joaoUnit === claraUnit) {
      // One exchange between two people of the same unit counts once for it.
      expect(joaoMarch).toMatchObject({
        listingsPublished: 1,
        exchangesCompleted: 1,
        reviewsGiven: 1,
      });
    } else {
      expect(joaoMarch).toMatchObject({
        listingsPublished: 1,
        exchangesCompleted: 1,
        reviewsGiven: 0,
      });
      expect(claraMarch).toMatchObject({
        listingsPublished: 0,
        exchangesCompleted: 1,
        reviewsGiven: 1,
      });
    }
    expect(joao?.months[2]).toMatchObject({ listingsPublished: 0 });
    expect(joao?.totals.listingsPublished).toBe(1);
  });

  it('lists every unit of the condominium, active or not', async () => {
    const response = await report('from=2020-03&to=2020-03');
    const body = engagementReportResponseSchema.parse(response.json());
    const condominium = await database.condominium.findUniqueOrThrow({
      where: { externalId: JARDINS },
      select: { _count: { select: { units: true } } },
    });
    expect(body.items.length).toBe(Math.min(100, condominium._count.units));
  });

  it('never carries the words of a review (RN21)', async () => {
    const response = await report('from=2020-03&to=2020-03');
    expect(response.body).not.toContain(SECRET_REVIEW);
    expect(response.body).not.toContain('comment');
  });

  it('writes report_generated to the audit log', async () => {
    // Counted by the period this suite alone asks for, so another suite's reports do not interfere.
    const mine = {
      action: 'report_generated' as const,
      context: { path: ['from'], equals: '2019-01' },
    };
    const before = await database.auditLog.count({ where: mine });
    await report('from=2019-01&to=2019-01');
    const after = await database.auditLog.count({ where: mine });
    expect(after).toBe(before + 1);
  });

  it('refuses a period that ends before it starts, or that is longer than a year', async () => {
    expect((await report('from=2020-05&to=2020-03')).statusCode).toBe(400);
    expect((await report('from=2020-01&to=2021-03')).statusCode).toBe(400);
    expect((await report('from=2020-13')).statusCode).toBe(400);
  });

  it('is for the manager only', async () => {
    expect((await report('from=2020-03&to=2020-03', CLARA)).statusCode).toBe(403);
  });
});
