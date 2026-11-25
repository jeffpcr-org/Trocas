import { DEV_CONDOMINIUM_HEADER, DEV_USER_HEADER, type SessionContext } from '@trocas/contract';
import { loadAppConfig, loadDatabaseConfig, type AppConfig } from '../../src/bootstrap/env.js';
import { createDatabase, type Database } from '../../src/infra/database.js';
import { buildServer, type BuiltServer } from '../../src/server.js';

/** The two seeded condominiums, by their external id. */
export const HORIZONTE = 'condo_torres_60';
export const JARDINS = 'condo_ruas_60';

/** Seed users that exist in **both** condominiums, which is the whole point of them. */
export const CLARA = 'usr_clara';
export const JOAO = 'usr_joao';
export const ANA = 'usr_ana';

/**
 * Configuration for the suites: the real configuration, pointed at the test database.
 *
 * The rate limit is raised because a test file makes more requests in a second than a person does in
 * an hour, and the limit is not what these suites are checking. Logging is silenced so a failure is
 * readable.
 */
export function testConfig(): AppConfig {
  const base = loadAppConfig();
  const database = loadDatabaseConfig();

  if (database.testDatabase === undefined) {
    throw new Error('POSTGRES_TEST_DB is required to run the integration suite.');
  }

  return {
    ...base,
    nodeEnv: 'test',
    logLevel: 'fatal',
    rateLimit: { max: 100_000, window: '1 minute' },
    database: { ...database, database: database.testDatabase },
  };
}

export async function startTestServer(): Promise<BuiltServer> {
  return buildServer({ config: testConfig() });
}

export function testDatabase(): Database {
  const config = testConfig();
  return createDatabase(config.database);
}

/** The identity headers for a seed user. Omit the condominium to exercise the ambiguous case. */
export function actingAs(
  externalUserId: string,
  condominiumExternalId?: string,
): Record<string, string> {
  return {
    [DEV_USER_HEADER]: externalUserId,
    ...(condominiumExternalId === undefined
      ? {}
      : { [DEV_CONDOMINIUM_HEADER]: condominiumExternalId }),
  };
}

/** Resolves a seed user to the internal ids the API works with. */
export async function resolveSession(
  database: Database,
  externalUserId: string,
  condominiumExternalId: string,
): Promise<SessionContext> {
  const user = await database.user.findFirstOrThrow({
    where: { externalUserId, condominium: { externalId: condominiumExternalId } },
    select: { id: true, condominiumId: true, role: true },
  });

  return { userId: user.id, condominiumId: user.condominiumId, role: user.role };
}

export const BRUNO = 'usr_bruno';

/** The internal id of a seed user in one condominium. */
export async function userIdIn(
  database: Database,
  condominiumExternalId: string,
  externalUserId: string,
): Promise<string> {
  const user = await database.user.findFirstOrThrow({
    where: { externalUserId, condominium: { externalId: condominiumExternalId } },
    select: { id: true },
  });
  return user.id;
}

export interface MarketFixture {
  readonly listingId: string;
  /** An open exchange between Clara and Seu João. */
  readonly exchangeId: string;
  /** A notice the manager published, so the notice routes have something to probe. */
  readonly noticeId: string;
  /**
   * A block window a month ahead, so the block-window routes have something to probe. In the future
   * on purpose: an active one would refuse every exchange the other suites try to open.
   */
  readonly blockWindowId: string;
  /** A dispute Clara opened about the open exchange, so the dispute routes have something to probe. */
  readonly disputeId: string;
  /** A notification for Clara about the open exchange, so the notification routes have one to probe. */
  readonly notificationId: string;
}

/** Every fixture block window carries this reason, so cleanup can find them without their ids. */
export const FIXTURE_BLOCK_REASON = 'Fixture: bloqueio criado pelo teste';

/**
 * One listing by Seu João and one open exchange on it by Clara, in the given condominium.
 *
 * The isolation suite needs something to be isolated: a collection that is empty in both condominiums
 * is trivially disjoint. Fixtures are created here and removed by `removeMarketFixtures`, rather than
 * living in the seed, because the seed is reapplied on every run and other suites assert that nobody
 * has reviews or exchanges yet.
 */
export async function createMarketFixture(
  database: Database,
  condominiumExternalId: string,
): Promise<MarketFixture> {
  const condominium = await database.condominium.findUniqueOrThrow({
    where: { externalId: condominiumExternalId },
    select: { id: true },
  });
  const category = await database.category.findFirstOrThrow({ select: { id: true } });
  const joao = await userIdIn(database, condominiumExternalId, JOAO);
  const clara = await userIdIn(database, condominiumExternalId, CLARA);

  const listing = await database.listing.create({
    data: {
      condominiumId: condominium.id,
      authorId: joao,
      categoryId: category.id,
      kind: 'offer',
      title: 'Fixture: conserto de móveis',
      description: 'Anúncio criado pelo teste e removido ao final.',
      status: 'active',
    },
    select: { id: true },
  });

  const exchange = await database.exchange.create({
    data: {
      condominiumId: condominium.id,
      listingId: listing.id,
      requesterId: clara,
      providerId: joao,
      status: 'requested',
    },
    select: { id: true },
  });

  // One completed exchange too, so the manager's ranking and log are not empty and "disjoint" means
  // something. It counts for Clara and for Seu João.
  const completedAt = new Date();
  await database.exchange.create({
    data: {
      condominiumId: condominium.id,
      listingId: listing.id,
      requesterId: clara,
      providerId: joao,
      status: 'completed',
      scheduledFor: new Date(completedAt.getTime() - 60_000),
      place: 'Hall',
      requesterConfirmedAt: completedAt,
      providerConfirmedAt: completedAt,
      completedAt,
    },
  });

  const notice = await database.notice.create({
    data: {
      condominiumId: condominium.id,
      authorId: await userIdIn(database, condominiumExternalId, ANA),
      title: 'Fixture: aviso do síndico',
      body: 'Aviso criado pelo teste e removido ao final.',
      publishedAt: new Date(),
    },
    select: { id: true },
  });

  const day = 24 * 60 * 60_000;
  const blockWindow = await database.blockWindow.create({
    data: {
      condominiumId: condominium.id,
      createdById: await userIdIn(database, condominiumExternalId, ANA),
      startsAt: new Date(Date.now() + 30 * day),
      endsAt: new Date(Date.now() + 31 * day),
      reason: FIXTURE_BLOCK_REASON,
    },
    select: { id: true },
  });

  const dispute = await database.dispute.create({
    data: {
      condominiumId: condominium.id,
      exchangeId: exchange.id,
      openedById: clara,
      reason: 'Fixture: disputa criada pelo teste e removida ao final.',
    },
    select: { id: true },
  });

  const notification = await database.notification.create({
    data: {
      condominiumId: condominium.id,
      userId: clara,
      kind: 'exchange_accepted',
      payload: { exchangeId: exchange.id },
    },
    select: { id: true },
  });

  return {
    listingId: listing.id,
    exchangeId: exchange.id,
    noticeId: notice.id,
    blockWindowId: blockWindow.id,
    disputeId: dispute.id,
    notificationId: notification.id,
  };
}

/**
 * Removes everything a suite created, children first: the schema restricts deleting a parent.
 *
 * Notices are removed by id; the audit entries written about them are removed with them, since the
 * audit log has no foreign key to a notice and would otherwise outlive the suite.
 */
export async function removeMarketData(
  database: Database,
  ids: { listingIds: readonly string[]; noticeIds?: readonly string[] },
): Promise<void> {
  // Fixture block windows are found by their reason, so a suite that only passes listing ids still
  // leaves none behind. Their audit entries, if a test closed one, go with them.
  const fixtureWindows = await database.blockWindow.findMany({
    where: { reason: FIXTURE_BLOCK_REASON },
    select: { id: true },
  });
  const fixtureWindowIds = fixtureWindows.map((window) => window.id);
  if (fixtureWindowIds.length > 0) {
    await database.auditLog.deleteMany({ where: { objectId: { in: fixtureWindowIds } } });
    await database.blockWindow.deleteMany({ where: { id: { in: fixtureWindowIds } } });
  }

  const noticeIds = [...(ids.noticeIds ?? [])];
  if (noticeIds.length > 0) {
    await database.notification.deleteMany({
      where: { OR: noticeIds.map((id) => ({ payload: { path: ['noticeId'], equals: id } })) },
    });
    await database.auditLog.deleteMany({ where: { objectId: { in: noticeIds } } });
    await database.notice.deleteMany({ where: { id: { in: noticeIds } } });
  }

  const listingIds = [...ids.listingIds];
  if (listingIds.length === 0) return;

  const exchanges = await database.exchange.findMany({
    where: { listingId: { in: listingIds } },
    select: { id: true },
  });
  const exchangeIds = exchanges.map((exchange) => exchange.id);

  // Notifications only point at an exchange (by id, in their payload), so nothing cascades to them.
  if (exchangeIds.length > 0) {
    await database.notification.deleteMany({
      where: {
        OR: exchangeIds.map((id) => ({ payload: { path: ['exchangeId'], equals: id } })),
      },
    });
  }

  // Disputes go with their exchange (cascade), but the audit entries about them do not.
  const disputes = await database.dispute.findMany({
    where: { exchangeId: { in: exchangeIds } },
    select: { id: true },
  });
  const disputeIds = disputes.map((dispute) => dispute.id);
  if (disputeIds.length > 0) {
    await database.auditLog.deleteMany({ where: { objectId: { in: disputeIds } } });
    await database.dispute.deleteMany({ where: { id: { in: disputeIds } } });
  }

  await database.review.deleteMany({ where: { exchangeId: { in: exchangeIds } } });
  await database.exchangeMessage.deleteMany({ where: { exchangeId: { in: exchangeIds } } });
  await database.exchange.deleteMany({ where: { id: { in: exchangeIds } } });
  await database.listing.deleteMany({ where: { id: { in: listingIds } } });
}

/** A category id from the taxonomy, for creating listings through the API. */
export async function someCategoryId(database: Database): Promise<string> {
  const category = await database.category.findFirstOrThrow({
    select: { id: true },
    orderBy: { sortOrder: 'asc' },
  });
  return category.id;
}

/** One resident id from a condominium, for probing a route from the other one. */
export async function someResidentIdIn(
  database: Database,
  condominiumExternalId: string,
  excludeExternalUserId?: string,
): Promise<string> {
  const user = await database.user.findFirstOrThrow({
    where: {
      condominium: { externalId: condominiumExternalId },
      ...(excludeExternalUserId === undefined
        ? {}
        : { externalUserId: { not: excludeExternalUserId } }),
    },
    select: { id: true },
    orderBy: { externalUserId: 'asc' },
  });

  return user.id;
}
