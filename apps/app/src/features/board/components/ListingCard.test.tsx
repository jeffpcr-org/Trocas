import { fireEvent, render, screen } from '@testing-library/react-native';
import type { Listing } from '@trocas/contract';
import { ListingCard } from './ListingCard';

function listing(overrides: Partial<Listing> = {}): Listing {
  return {
    id: '0192f3a1-0000-7000-8000-000000000001',
    kind: 'offer',
    title: 'Marcenaria e pequenos reparos',
    description: 'Conserto portas e gavetas.',
    status: 'active',
    category: { id: '0192f3a1-0000-7000-8000-000000000002', slug: 'home-repairs', name: 'Reparos' },
    author: {
      id: '0192f3a1-0000-7000-8000-000000000003',
      displayName: 'Seu Joao',
      location: 'Torre C',
      reputation: { average: 4.7, total: 3, state: 'established' },
    },
    isMine: false,
    canRequest: true,
    createdAt: '2026-10-14T12:00:00.000Z',
    ...overrides,
  };
}

describe('ListingCard', () => {
  it('says offer or request in words, not only in colour', async () => {
    await render(<ListingCard listing={listing()} onPress={jest.fn()} />);
    expect(screen.getByText('Oferta')).toBeTruthy();

    await render(<ListingCard listing={listing({ kind: 'request' })} onPress={jest.fn()} />);
    expect(screen.getByText('Pedido')).toBeTruthy();
  });

  it('shows who published it and how far to trust them', async () => {
    await render(<ListingCard listing={listing()} onPress={jest.fn()} />);

    expect(screen.getByText('Seu Joao')).toBeTruthy();
    expect(screen.getByText('Torre C')).toBeTruthy();
    expect(screen.getByText('4,7 · 3 avaliações')).toBeTruthy();
  });

  it('shows "reputação em formação" for an author with a couple of reviews', async () => {
    await render(
      <ListingCard
        listing={listing({
          author: {
            id: '0192f3a1-0000-7000-8000-000000000003',
            displayName: 'Bruno',
            location: 'Torre A',
            reputation: { average: 5, total: 1, state: 'forming' },
          },
        })}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText('Reputação em formação')).toBeTruthy();
    expect(screen.queryByText('5,0')).toBeNull();
  });

  it('marks a closed listing', async () => {
    await render(<ListingCard listing={listing({ status: 'closed' })} onPress={jest.fn()} />);
    expect(screen.getByText('Encerrado')).toBeTruthy();
  });

  it('opens the listing when the card is tapped', async () => {
    const onPress = jest.fn();
    await render(<ListingCard listing={listing()} onPress={onPress} />);

    await fireEvent.press(screen.getByText('Marcenaria e pequenos reparos'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
