import type { LogExchange } from '@trocas/contract';
import { render, screen } from '@testing-library/react-native';
import { LogTable } from './LogTable';

const exchange = (overrides: Partial<LogExchange> = {}): LogExchange => ({
  id: '0192f3a1-0000-7000-8000-000000000010',
  status: 'completed',
  listing: { id: '0192f3a1-0000-7000-8000-000000000011', title: 'Marcenaria', kind: 'offer' },
  requester: { id: '0192f3a1-0000-7000-8000-000000000012', displayName: 'Clara', location: null },
  provider: { id: '0192f3a1-0000-7000-8000-000000000001', displayName: 'Seu Joao', location: null },
  scheduledFor: null,
  completedAt: '2026-10-14T12:00:00.000Z',
  createdAt: '2026-10-10T12:00:00.000Z',
  updatedAt: '2026-10-14T12:00:00.000Z',
  ...overrides,
});

describe('LogTable', () => {
  it('names its columns', async () => {
    await render(<LogTable items={[exchange()]} />);

    for (const column of ['ESTADO', 'TROCA', 'PEDIDA POR', 'PRESTADA POR', 'ATUALIZADA EM']) {
      expect(screen.getByText(column)).toBeTruthy();
    }
  });

  it('shows one row per exchange with who, what and where it stands', async () => {
    await render(
      <LogTable
        items={[
          exchange(),
          exchange({
            id: '0192f3a1-0000-7000-8000-000000000020',
            status: 'requested',
            listing: {
              id: '0192f3a1-0000-7000-8000-000000000021',
              title: 'Aulas de violão',
              kind: 'offer',
            },
          }),
        ]}
      />,
    );

    expect(screen.getByText('Marcenaria')).toBeTruthy();
    expect(screen.getByText('Aulas de violão')).toBeTruthy();
    expect(screen.getAllByText('Clara')).toHaveLength(2);
    expect(screen.getAllByText('Seu Joao')).toHaveLength(2);
  });
});
