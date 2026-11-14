import { fireEvent, render, screen } from '@testing-library/react-native';
import type { RankingEntry } from '@trocas/contract';
import { RankingList } from './RankingList';

const entry = (overrides: Partial<RankingEntry> = {}): RankingEntry => ({
  id: '0192f3a1-0000-7000-8000-000000000001',
  displayName: 'Seu Joao',
  location: 'Rua dos Ipes',
  completedExchanges: 4,
  reputation: { average: 4.8, total: 4, state: 'established' },
  ...overrides,
});

describe('RankingList', () => {
  it('numbers the residents in the order it was given', async () => {
    await render(
      <RankingList
        entries={[
          entry(),
          entry({ id: '0192f3a1-0000-7000-8000-000000000002', displayName: 'Clara' }),
        ]}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByLabelText(/^1º, Seu Joao/)).toBeTruthy();
    expect(screen.getByLabelText(/^2º, Clara/)).toBeTruthy();
  });

  it('says how many exchanges, with the singular when there is one', async () => {
    await render(
      <RankingList
        entries={[
          entry({ completedExchanges: 4 }),
          entry({
            id: '0192f3a1-0000-7000-8000-000000000002',
            displayName: 'Bruno',
            completedExchanges: 1,
          }),
        ]}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText('4 trocas')).toBeTruthy();
    expect(screen.getByText('1 troca')).toBeTruthy();
  });

  it('shows the same reputation wording as everywhere else, not a bare number', async () => {
    await render(
      <RankingList
        entries={[entry({ reputation: { average: 5, total: 1, state: 'forming' } })]}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText(/Reputação em formação/)).toBeTruthy();
  });

  it('opens the profile of the resident that was tapped', async () => {
    const onOpen = jest.fn();
    await render(<RankingList entries={[entry()]} onOpen={onOpen} />);

    await fireEvent.press(screen.getByLabelText(/^1º, Seu Joao/));

    expect(onOpen).toHaveBeenCalledWith('0192f3a1-0000-7000-8000-000000000001');
  });
});
