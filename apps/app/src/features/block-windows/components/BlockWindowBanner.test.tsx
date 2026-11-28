import { render, screen } from '@testing-library/react-native';
import type { BlockWindow } from '@trocas/contract';
import { BlockWindowBanner } from './BlockWindowBanner';

const base: BlockWindow = {
  id: '0192f3a1-0000-7000-8000-000000000001',
  reason: 'Obra no hall do bloco A',
  startsAt: '2026-11-23T12:00:00.000Z',
  endsAt: '2026-11-25T12:00:00.000Z',
  closedAt: null,
  status: 'active',
  createdByName: 'Ana',
  createdAt: '2026-11-22T12:00:00.000Z',
};

describe('BlockWindowBanner', () => {
  it('tells residents that new exchanges are paused, and why', async () => {
    await render(<BlockWindowBanner window={base} />);

    expect(screen.getByText(/Novas trocas pausadas até/)).toBeTruthy();
    expect(screen.getByText('Obra no hall do bloco A')).toBeTruthy();
  });

  it('announces a pause that has not started yet', async () => {
    await render(<BlockWindowBanner window={{ ...base, status: 'scheduled' }} />);

    expect(screen.getByText(/serão pausadas a partir de/)).toBeTruthy();
  });
});
