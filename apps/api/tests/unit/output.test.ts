import { publicResidentSchema } from '@trocas/contract';
import { describe, expect, it } from 'vitest';
import { toOwnProfile, toPublicResident, type ResidentRecord } from '../../src/output/resident.js';

/**
 * The output layer (RFC §12).
 *
 * These tests exist because the allowlist is the last thing standing between the database row and the
 * response. They are written against a record that deliberately carries fields nobody should ever see,
 * so "the DTO copied too much" fails here rather than in production.
 */
const record = (overrides: Partial<ResidentRecord> = {}): ResidentRecord => ({
  id: '0192f3a1-0000-7000-8000-000000000001',
  displayName: 'Seu Joao',
  active: true,
  unit: { code: 'C-501', location: { name: 'Torre C' } },
  profile: { bio: 'Marceneiro aposentado.', showsUnit: false },
  skills: [
    {
      note: 'Faço prateleiras',
      skill: {
        id: '0192f3a1-0000-7000-8000-000000000002',
        slug: 'carpentry',
        name: 'Marcenaria',
        category: {
          id: '0192f3a1-0000-7000-8000-000000000003',
          slug: 'home-repairs',
          name: 'Reparos',
        },
      },
    },
  ],
  reviewsReceived: [],
  ...overrides,
});

describe('the public resident profile', () => {
  it('matches the contract exactly, with no field left over', () => {
    // The schema is strict, so an extra key fails this.
    expect(() => publicResidentSchema.parse(toPublicResident(record(), 0))).not.toThrow();
  });

  it('omits every field that is not public (RN22, §10.2)', () => {
    const serialised = JSON.stringify(toPublicResident(record(), 0));

    for (const forbidden of [
      'email',
      'fullName',
      'condominiumId',
      'externalUserId',
      'role',
      'mockUnitLabel',
      'bio',
    ]) {
      expect(serialised).not.toContain(forbidden);
    }
  });

  it('keeps the location, which locates a neighbour without being an address', () => {
    expect(toPublicResident(record(), 0).location).toBe('Torre C');
  });

  it('masks the unit by default (RN23)', () => {
    expect(toPublicResident(record(), 0).unit).toBeNull();
  });

  it('shows the unit only when the resident opted in', () => {
    const opted = record({ profile: { bio: null, showsUnit: true } });
    expect(toPublicResident(opted, 0).unit).toBe('C-501');
  });

  it('treats a missing profile row as masked, not as visible', () => {
    // When the state is unclear the safe reading is the private one.
    expect(toPublicResident(record({ profile: null }), 0).unit).toBeNull();
  });

  it('carries the reputation derived from the reviews', () => {
    const reviewed = record({ reviewsReceived: [{ score: 5 }, { score: 4 }, { score: 5 }] });
    expect(toPublicResident(reviewed, 7).reputation.state).toBe('established');
    expect(toPublicResident(reviewed, 7).completedExchanges).toBe(7);
  });
});

describe('the resident’s own profile', () => {
  it('shows them what a neighbour currently sees', () => {
    const masked = toOwnProfile(record());
    expect(masked.unitAsSeenByNeighbours).toBeNull();

    const revealed = toOwnProfile(record({ profile: { bio: null, showsUnit: true } }));
    expect(revealed.unitAsSeenByNeighbours).toBe('C-501');
  });

  it('includes the bio, which the public profile does not', () => {
    expect(toOwnProfile(record()).bio).toBe('Marceneiro aposentado.');
  });
});
