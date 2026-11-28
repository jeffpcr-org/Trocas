import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useMe } from '@/features/session';
import { PanelScreen } from './PanelScreen';
import { useLogExchanges, useRanking } from '../hooks/use-manager';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/features/session');
jest.mock('../hooks/use-manager');

const PHONE = {
  frame: { x: 0, y: 0, width: 375, height: 812 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const render_ = () =>
  render(
    <SafeAreaProvider initialMetrics={PHONE}>
      <PanelScreen />
    </SafeAreaProvider>,
  );

function asRole(role: 'manager' | 'resident') {
  jest.mocked(useMe).mockReturnValue({
    isPending: false,
    isError: false,
    isSuccess: true,
    data: { role },
  } as unknown as ReturnType<typeof useMe>);
}

beforeEach(() => {
  // Calls accumulate across tests unless cleared, and one test asserts that nothing was called.
  jest.mocked(useRanking).mockClear();
  jest.mocked(useLogExchanges).mockClear();

  jest.mocked(useRanking).mockReturnValue({
    isPending: false,
    isError: false,
    isSuccess: true,
    data: {
      period: '30d',
      items: [
        {
          id: '0192f3a1-0000-7000-8000-000000000001',
          displayName: 'Seu Joao',
          location: 'Rua dos Ipes',
          completedExchanges: 3,
          reputation: { average: 4.7, total: 3, state: 'established' },
        },
      ],
    },
  } as unknown as ReturnType<typeof useRanking>);

  jest.mocked(useLogExchanges).mockReturnValue({
    isPending: false,
    isError: false,
    isSuccess: true,
    hasNextPage: false,
    data: {
      pages: [
        {
          nextCursor: null,
          items: [
            {
              id: '0192f3a1-0000-7000-8000-000000000010',
              status: 'completed',
              listing: {
                id: '0192f3a1-0000-7000-8000-000000000011',
                title: 'Marcenaria',
                kind: 'offer',
              },
              requester: {
                id: '0192f3a1-0000-7000-8000-000000000012',
                displayName: 'Clara',
                location: 'Torre A',
              },
              provider: {
                id: '0192f3a1-0000-7000-8000-000000000001',
                displayName: 'Seu Joao',
                location: 'Rua dos Ipes',
              },
              scheduledFor: null,
              completedAt: '2026-10-14T12:00:00.000Z',
              createdAt: '2026-10-10T12:00:00.000Z',
              updatedAt: '2026-10-14T12:00:00.000Z',
            },
          ],
        },
      ],
    },
  } as unknown as ReturnType<typeof useLogExchanges>);
});

describe('PanelScreen', () => {
  it('shows the manager the ranking and the exchange log', async () => {
    asRole('manager');
    await render_();

    expect(screen.getByText('Painel do síndico')).toBeTruthy();
    expect(screen.getByText('Moradores mais ativos')).toBeTruthy();
    expect(screen.getByText('3 trocas')).toBeTruthy();
    expect(screen.getByText('Log de trocas')).toBeTruthy();
    expect(screen.getByText('Marcenaria')).toBeTruthy();
    expect(screen.getByText('Pedida por Clara')).toBeTruthy();
    expect(screen.getByText('Prestada por Seu Joao')).toBeTruthy();
  });

  it('offers the way into the notice board', async () => {
    asRole('manager');
    await render_();

    expect(screen.getByText('Gerenciar avisos')).toBeTruthy();
  });

  it('shows a resident a notice instead of the panel, and never asks the API for it', async () => {
    asRole('resident');
    await render_();

    expect(screen.getByText('Esta área é só para o síndico.')).toBeTruthy();
    expect(screen.queryByText('Moradores mais ativos')).toBeNull();
    // The manager hooks live in a component that is never mounted for a resident, so no request is
    // sent that the server would only refuse.
    expect(useRanking).not.toHaveBeenCalled();
    expect(useLogExchanges).not.toHaveBeenCalled();
  });

  it('says so when nobody has completed an exchange in the period', async () => {
    asRole('manager');
    jest.mocked(useRanking).mockReturnValue({
      isPending: false,
      isError: false,
      isSuccess: true,
      data: { period: '30d', items: [] },
    } as unknown as ReturnType<typeof useRanking>);
    await render_();

    expect(screen.getByText('Nenhuma troca concluída neste período.')).toBeTruthy();
  });
});
