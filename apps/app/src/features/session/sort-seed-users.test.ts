import type { SeedUser } from '@trocas/contract';
import { sortSeedUsers } from './sort-seed-users';

const user = (externalUserId: string, displayName: string, condominiumName: string): SeedUser => ({
  externalUserId,
  condominiumExternalId: condominiumName === 'Horizonte' ? 'condo_torres_60' : 'condo_ruas_60',
  condominiumName,
  displayName,
  role: 'resident',
  unitCode: 'A-101',
});

describe('sortSeedUsers', () => {
  it('puts the four personas first, in demo order, and fillers after by name', () => {
    const sorted = sortSeedUsers([
      user('usr_viz_01', 'Adriana', 'Horizonte'),
      user('usr_ana', 'Ana', 'Horizonte'),
      user('usr_viz_02', 'Aline', 'Horizonte'),
      user('usr_bruno', 'Bruno', 'Horizonte'),
      user('usr_joao', 'Seu Joao', 'Horizonte'),
      user('usr_clara', 'Clara', 'Horizonte'),
    ]);

    expect(sorted.map((u) => u.externalUserId)).toEqual([
      'usr_clara',
      'usr_joao',
      'usr_bruno',
      'usr_ana',
      'usr_viz_01',
      'usr_viz_02',
    ]);
  });

  it('keeps the same persona from both condominiums side by side', () => {
    const sorted = sortSeedUsers([
      user('usr_joao', 'Seu Joao', 'Jardins'),
      user('usr_clara', 'Clara', 'Jardins'),
      user('usr_clara', 'Clara', 'Horizonte'),
    ]);

    expect(sorted.map((u) => `${u.externalUserId}@${u.condominiumName}`)).toEqual([
      'usr_clara@Horizonte',
      'usr_clara@Jardins',
      'usr_joao@Jardins',
    ]);
  });

  it('does not change the list it was given', () => {
    const input = [
      user('usr_viz_01', 'Zeca', 'Horizonte'),
      user('usr_clara', 'Clara', 'Horizonte'),
    ];
    sortSeedUsers(input);
    expect(input[0]?.externalUserId).toBe('usr_viz_01');
  });
});
