import { render, screen } from '@testing-library/react-native';
import type { Dispute } from '@trocas/contract';
import { DisputeCard } from './DisputeCard';

const dispute = (overrides: Partial<Dispute> = {}): Dispute => ({
  id: '0192f3a1-0000-7000-8000-000000000001',
  exchangeId: '0192f3a1-0000-7000-8000-000000000002',
  status: 'open',
  reason: 'A parede ficou sem pintar.',
  openedByMe: true,
  resolution: null,
  resolvedAt: null,
  createdAt: '2026-11-23T12:00:00.000Z',
  ...overrides,
});

describe('DisputeCard', () => {
  it('shows what was reported and that it waits for the manager', async () => {
    await render(<DisputeCard dispute={dispute()} />);

    expect(screen.getByText('Aguardando o síndico')).toBeTruthy();
    expect(screen.getByText('A parede ficou sem pintar.')).toBeTruthy();
    expect(screen.getByText(/Você relatou/)).toBeTruthy();
    expect(screen.queryByText('Decisão do síndico')).toBeNull();
  });

  it('shows the manager’s decision once it is recorded', async () => {
    await render(
      <DisputeCard
        dispute={dispute({
          status: 'resolved',
          openedByMe: false,
          resolution: 'O serviço será refeito no sábado.',
          resolvedAt: '2026-11-24T12:00:00.000Z',
        })}
      />,
    );

    expect(screen.getByText('Resolvida')).toBeTruthy();
    expect(screen.getByText(/A outra pessoa relatou/)).toBeTruthy();
    expect(screen.getByText('O serviço será refeito no sábado.')).toBeTruthy();
  });
});
