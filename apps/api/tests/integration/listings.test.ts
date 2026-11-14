import { listingSchema, listingsListResponseSchema } from '@trocas/contract';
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
} from './helpers.js';

/**
 * The board (epic B): publishing, searching, filtering and closing, and the rules around who may do
 * what to a listing (RN04–RN06, F01–F03).
 */
const server = await startTestServer();
const database = testDatabase();
const createdListingIds: string[] = [];

afterAll(async () => {
  await removeMarketData(database, { listingIds: createdListingIds });
  await server.app.close();
  await server.database.$disconnect();
  await database.$disconnect();
});

async function publish(
  as: string,
  condominium: string,
  overrides: Record<string, unknown> = {},
): Promise<ReturnType<typeof listingSchema.parse>> {
  const response = await server.app.inject({
    method: 'POST',
    url: '/api/v1/listings',
    headers: actingAs(as, condominium),
    payload: {
      kind: 'offer',
      categoryId: await someCategoryId(database),
      title: 'Aulas de violão para iniciantes',
      description: 'Ensino os primeiros acordes em encontros de uma hora, no salão de festas.',
      ...overrides,
    },
  });

  expect(response.statusCode).toBe(201);
  const listing = listingSchema.parse(response.json());
  createdListingIds.push(listing.id);
  return listing;
}

async function board(as: string, condominium: string, query = ''): Promise<string[]> {
  const response = await server.app.inject({
    method: 'GET',
    url: `/api/v1/listings?limit=100${query}`,
    headers: actingAs(as, condominium),
  });
  expect(response.statusCode).toBe(200);
  return listingsListResponseSchema.parse(response.json()).items.map((item) => item.id);
}

describe('publishing (F01, RN04, RN05)', () => {
  it('creates an active listing authored by the caller, whatever the body says', async () => {
    const listing = await publish(CLARA, JARDINS);

    expect(listing.status).toBe('active');
    expect(listing.kind).toBe('offer');
    expect(listing.isMine).toBe(true);
    // Your own listing is not something you can ask for (RN07).
    expect(listing.canRequest).toBe(false);
  });

  it('refuses an author or a condominium in the body instead of ignoring it', async () => {
    const response = await server.app.inject({
      method: 'POST',
      url: '/api/v1/listings',
      headers: actingAs(CLARA, JARDINS),
      payload: {
        kind: 'offer',
        categoryId: await someCategoryId(database),
        title: 'Título válido',
        description: 'Descrição com mais de dez caracteres.',
        authorId: '0192f3a1-0000-7000-8000-000000000000',
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json<{ error: string }>().error).toBe('validation_failed');
  });

  it.each([
    ['a title that is too short', { title: 'ab' }],
    ['a description that is too short', { description: 'curta' }],
    ['an unknown kind', { kind: 'swap' }],
    ['a title that is only spaces', { title: '     ' }],
  ])('refuses %s', async (_label, overrides) => {
    const response = await server.app.inject({
      method: 'POST',
      url: '/api/v1/listings',
      headers: actingAs(CLARA, JARDINS),
      payload: {
        kind: 'offer',
        categoryId: await someCategoryId(database),
        title: 'Título válido',
        description: 'Descrição com mais de dez caracteres.',
        ...overrides,
      },
    });

    expect(response.statusCode).toBe(400);
  });

  it('answers 422 for a category outside the taxonomy', async () => {
    const response = await server.app.inject({
      method: 'POST',
      url: '/api/v1/listings',
      headers: actingAs(CLARA, JARDINS),
      payload: {
        kind: 'offer',
        categoryId: '0192f3a1-0000-7000-8000-000000000000',
        title: 'Título válido',
        description: 'Descrição com mais de dez caracteres.',
      },
    });

    expect(response.statusCode).toBe(422);
  });

  it('is visible to the condominium and to nobody in the other one (RN04)', async () => {
    const listing = await publish(JOAO, JARDINS, { title: 'Conserto de cadeiras de madeira' });

    expect(await board(BRUNO, JARDINS)).toContain(listing.id);
    expect(await board(BRUNO, HORIZONTE)).not.toContain(listing.id);
  });
});

describe('searching and filtering (F02, F03)', () => {
  it('finds a listing by a word in its title, ignoring case and accents of case', async () => {
    const listing = await publish(CLARA, JARDINS, { title: 'Reforma de BICICLETAS antigas' });

    expect(await board(BRUNO, JARDINS, '&q=bicicletas')).toContain(listing.id);
    expect(await board(BRUNO, JARDINS, '&q=zzzxyzzy')).toEqual([]);
  });

  it('finds a listing by a word in its description', async () => {
    const listing = await publish(CLARA, JARDINS, {
      description: 'Conserto de alicates, martelos e outras ferramentas manuais do prédio.',
    });

    expect(await board(BRUNO, JARDINS, '&q=martelos')).toContain(listing.id);
  });

  it('filters by kind', async () => {
    const request = await publish(CLARA, JARDINS, {
      kind: 'request',
      title: 'Preciso de ajuda com uma mudança',
    });
    const offer = await publish(CLARA, JARDINS, { title: 'Ofereço ajuda com mudanças' });

    const requests = await board(BRUNO, JARDINS, '&kind=request');
    expect(requests).toContain(request.id);
    expect(requests).not.toContain(offer.id);
  });

  it('filters by category', async () => {
    const category = await database.category.findFirstOrThrow({
      select: { id: true },
      orderBy: { sortOrder: 'desc' },
    });
    const listing = await publish(CLARA, JARDINS, { categoryId: category.id });
    const otherCategory = await publish(CLARA, JARDINS);

    const ids = await board(BRUNO, JARDINS, `&categoryId=${category.id}`);
    expect(ids).toContain(listing.id);
    expect(ids).not.toContain(otherCategory.id);
  });

  it('refuses a rating outside 1 to 5', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/listings?minRating=9',
      headers: actingAs(BRUNO, JARDINS),
    });
    expect(response.statusCode).toBe(400);
  });

  it('refuses an unknown query parameter instead of ignoring it', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/listings?condominiumId=anything',
      headers: actingAs(BRUNO, JARDINS),
    });
    expect(response.statusCode).toBe(400);
  });
});

describe('editing and closing (B2, RN06)', () => {
  it('lets the author edit, and refuses everyone else with 403', async () => {
    const listing = await publish(CLARA, JARDINS);

    const byAuthor = await server.app.inject({
      method: 'PATCH',
      url: `/api/v1/listings/${listing.id}`,
      headers: actingAs(CLARA, JARDINS),
      payload: { title: 'Aulas de violão e ukulele' },
    });
    expect(byAuthor.statusCode).toBe(200);
    expect(listingSchema.parse(byAuthor.json()).title).toBe('Aulas de violão e ukulele');

    // Same condominium, so the listing is visible to Bruno and 403 leaks nothing.
    const byNeighbour = await server.app.inject({
      method: 'PATCH',
      url: `/api/v1/listings/${listing.id}`,
      headers: actingAs(BRUNO, JARDINS),
      payload: { title: 'Sequestrado' },
    });
    expect(byNeighbour.statusCode).toBe(403);
    expect(byNeighbour.json<{ error: string }>().error).toBe('forbidden');
  });

  it('does not let the kind change after creation', async () => {
    const listing = await publish(CLARA, JARDINS);

    const response = await server.app.inject({
      method: 'PATCH',
      url: `/api/v1/listings/${listing.id}`,
      headers: actingAs(CLARA, JARDINS),
      payload: { kind: 'request' },
    });
    expect(response.statusCode).toBe(400);
  });

  it('refuses an empty patch', async () => {
    const listing = await publish(CLARA, JARDINS);

    const response = await server.app.inject({
      method: 'PATCH',
      url: `/api/v1/listings/${listing.id}`,
      headers: actingAs(CLARA, JARDINS),
      payload: {},
    });
    expect(response.statusCode).toBe(400);
  });

  it('closes a listing: it leaves the board, stays under "mine", and cannot be reopened or edited', async () => {
    const listing = await publish(CLARA, JARDINS, { title: 'Anúncio que vou encerrar' });

    const closed = await server.app.inject({
      method: 'POST',
      url: `/api/v1/listings/${listing.id}/close`,
      headers: actingAs(CLARA, JARDINS),
    });
    expect(closed.statusCode).toBe(200);
    expect(listingSchema.parse(closed.json()).status).toBe('closed');

    expect(await board(BRUNO, JARDINS)).not.toContain(listing.id);
    expect(await board(CLARA, JARDINS, '&mine=true')).toContain(listing.id);

    const again = await server.app.inject({
      method: 'POST',
      url: `/api/v1/listings/${listing.id}/close`,
      headers: actingAs(CLARA, JARDINS),
    });
    expect(again.statusCode).toBe(409);

    const edit = await server.app.inject({
      method: 'PATCH',
      url: `/api/v1/listings/${listing.id}`,
      headers: actingAs(CLARA, JARDINS),
      payload: { title: 'Tentando editar' },
    });
    expect(edit.statusCode).toBe(409);
  });

  it('does not let a neighbour close someone else’s listing', async () => {
    const listing = await publish(CLARA, JARDINS);

    const response = await server.app.inject({
      method: 'POST',
      url: `/api/v1/listings/${listing.id}/close`,
      headers: actingAs(BRUNO, JARDINS),
    });
    expect(response.statusCode).toBe(403);
  });
});

describe('what a listing reveals about its author (RN22)', () => {
  it('carries the display name, the location and the reputation — nothing personal', async () => {
    const listing = await publish(JOAO, JARDINS);

    const response = await server.app.inject({
      method: 'GET',
      url: `/api/v1/listings/${listing.id}`,
      headers: actingAs(BRUNO, JARDINS),
    });

    expect(response.statusCode).toBe(200);
    for (const forbidden of ['email', 'fullName', 'externalUserId', 'condominiumId', 'unit']) {
      expect(response.body).not.toContain(forbidden);
    }
    expect(listingSchema.parse(response.json()).author.location).not.toBeNull();
  });
});
