import { categoriesResponseSchema, ownProfileSchema, publicResidentSchema } from '@trocas/contract';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { actingAs, JARDINS, startTestServer, testDatabase } from './helpers.js';

/**
 * Editing one's own profile (T-A02, A3).
 *
 * These are the only mutating suites, so they act as Bruno in the streets condominium — a persona no
 * other file asserts on — and restore what they changed. Tests that quietly depend on the order they
 * run in are tests that fail for reasons nobody can reproduce.
 */
const server = await startTestServer();
const database = testDatabase();

const asBruno = { headers: actingAs('usr_bruno', JARDINS) };
const asNeighbour = { headers: actingAs('usr_joao', JARDINS) };

let brunoId: string;
let carpentryId: string;
let englishId: string;

beforeAll(async () => {
  const bruno = await database.user.findFirstOrThrow({
    where: { externalUserId: 'usr_bruno', condominium: { externalId: JARDINS } },
    select: { id: true },
  });
  brunoId = bruno.id;

  const carpentry = await database.skill.findFirstOrThrow({ where: { slug: 'carpentry' } });
  const english = await database.skill.findFirstOrThrow({ where: { slug: 'english' } });
  carpentryId = carpentry.id;
  englishId = english.id;
});

afterAll(async () => {
  // Back to the seeded state, so a re-run without a reset behaves the same.
  await database.userSkill.deleteMany({ where: { userId: brunoId } });
  await database.residentProfile.update({
    where: { userId: brunoId },
    data: { bio: null, showsUnit: false },
  });
  await database.user.update({ where: { id: brunoId }, data: { displayName: 'Bruno' } });

  await server.app.close();
  await server.database.$disconnect();
  await database.$disconnect();
});

describe('validation at the edge (NF05, D7)', () => {
  it('refuses an unknown field instead of stripping it', async () => {
    const response = await server.app.inject({
      method: 'PATCH',
      url: '/api/v1/me/profile',
      ...asBruno,
      // A client that sends `role` has a bug or is probing. Silently ignoring it would leave its
      // author believing the field was honoured.
      payload: { displayName: 'Bruno A.', role: 'manager' },
    });

    expect(response.statusCode).toBe(400);
    const body = response.json<{ error: string; details: { path: string }[] }>();
    expect(body.error).toBe('validation_failed');
    expect(body.details.some((detail) => detail.path.startsWith('body'))).toBe(true);
  });

  it('refuses an attempt to move oneself to another condominium', async () => {
    const response = await server.app.inject({
      method: 'PATCH',
      url: '/api/v1/me/profile',
      ...asBruno,
      payload: { condominiumId: 'condo_torres_60' },
    });

    expect(response.statusCode).toBe(400);
  });

  it('refuses an empty patch', async () => {
    const response = await server.app.inject({
      method: 'PATCH',
      url: '/api/v1/me/profile',
      ...asBruno,
      payload: {},
    });

    expect(response.statusCode).toBe(400);
  });

  it('refuses a bio longer than the limit', async () => {
    const response = await server.app.inject({
      method: 'PATCH',
      url: '/api/v1/me/profile',
      ...asBruno,
      payload: { bio: 'a'.repeat(501) },
    });

    expect(response.statusCode).toBe(400);
  });

  it('refuses a skill that is not in the taxonomy', async () => {
    const response = await server.app.inject({
      method: 'PATCH',
      url: '/api/v1/me/profile',
      ...asBruno,
      payload: { skills: [{ skillId: '0192f3a1-0000-7000-8000-000000000000' }] },
    });

    expect(response.statusCode).toBe(422);
    expect(response.json<{ error: string }>().error).toBe('rule_violation');
  });

  it('refuses the same skill twice', async () => {
    const response = await server.app.inject({
      method: 'PATCH',
      url: '/api/v1/me/profile',
      ...asBruno,
      payload: { skills: [{ skillId: carpentryId }, { skillId: carpentryId }] },
    });

    expect(response.statusCode).toBe(422);
  });
});

describe('editing the profile', () => {
  it('changes the display name and the bio', async () => {
    const response = await server.app.inject({
      method: 'PATCH',
      url: '/api/v1/me/profile',
      ...asBruno,
      payload: { displayName: 'Bruno Costa', bio: 'Resolvo tudo pelo celular.' },
    });

    expect(response.statusCode).toBe(200);
    const profile = ownProfileSchema.parse(response.json());
    expect(profile.displayName).toBe('Bruno Costa');
    expect(profile.bio).toBe('Resolvo tudo pelo celular.');
  });

  it('replaces the skill list rather than merging it', async () => {
    const first = await server.app.inject({
      method: 'PATCH',
      url: '/api/v1/me/profile',
      ...asBruno,
      payload: {
        skills: [{ skillId: carpentryId, note: 'Montagem de móveis' }, { skillId: englishId }],
      },
    });
    expect(ownProfileSchema.parse(first.json()).skills).toHaveLength(2);

    const second = await server.app.inject({
      method: 'PATCH',
      url: '/api/v1/me/profile',
      ...asBruno,
      payload: { skills: [{ skillId: englishId }] },
    });

    const profile = ownProfileSchema.parse(second.json());
    expect(profile.skills).toHaveLength(1);
    expect(profile.skills[0]?.slug).toBe('english');
  });

  it('keeps the skill note and its category', async () => {
    const response = await server.app.inject({
      method: 'PATCH',
      url: '/api/v1/me/profile',
      ...asBruno,
      payload: { skills: [{ skillId: carpentryId, note: 'Faço prateleiras' }] },
    });

    const profile = ownProfileSchema.parse(response.json());
    expect(profile.skills[0]?.note).toBe('Faço prateleiras');
    expect(profile.skills[0]?.category.slug).toBe('home-repairs');
  });
});

describe('unit visibility is the resident’s to decide (RN23)', () => {
  async function unitAsSeenByNeighbour(): Promise<string | null> {
    const response = await server.app.inject({
      method: 'GET',
      url: `/api/v1/residents/${brunoId}`,
      ...asNeighbour,
    });
    expect(response.statusCode).toBe(200);
    return publicResidentSchema.parse(response.json()).unit;
  }

  it('starts masked', async () => {
    await server.app.inject({
      method: 'PATCH',
      url: '/api/v1/me/profile',
      ...asBruno,
      payload: { showsUnit: false },
    });

    expect(await unitAsSeenByNeighbour()).toBeNull();
  });

  it('reveals the unit when he opts in, and shows him what neighbours see', async () => {
    const response = await server.app.inject({
      method: 'PATCH',
      url: '/api/v1/me/profile',
      ...asBruno,
      payload: { showsUnit: true },
    });

    const profile = ownProfileSchema.parse(response.json());
    // Transparency in the LGPD sense is the person seeing their own public profile as a neighbour
    // sees it, not a notice saying that they could.
    expect(profile.unitAsSeenByNeighbours).toBe('IP-25');
    expect(await unitAsSeenByNeighbour()).toBe('IP-25');
  });

  it('masks it again when he changes his mind', async () => {
    const response = await server.app.inject({
      method: 'PATCH',
      url: '/api/v1/me/profile',
      ...asBruno,
      payload: { showsUnit: false },
    });

    expect(ownProfileSchema.parse(response.json()).unitAsSeenByNeighbours).toBeNull();
    expect(await unitAsSeenByNeighbour()).toBeNull();
  });
});

describe('the taxonomy', () => {
  it('is readable with a session and is the same for both condominiums', async () => {
    const response = await server.app.inject({
      method: 'GET',
      url: '/api/v1/categories',
      ...asBruno,
    });

    expect(response.statusCode).toBe(200);
    const categories = categoriesResponseSchema.parse(response.json());
    expect(categories.length).toBeGreaterThan(5);
    expect(categories.flatMap((category) => category.skills).length).toBeGreaterThan(20);

    // Global data, so no tenant leaks through it either way.
    expect(response.body).not.toContain('condominiumId');
  });
});
