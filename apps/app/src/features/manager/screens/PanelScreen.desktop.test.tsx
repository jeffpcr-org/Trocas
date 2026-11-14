import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useMe } from '@/features/session';
import { PanelScreen } from './PanelScreen';
import { useLogExchanges, useRanking } from '../hooks/use-manager';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/features/session');
jest.mock('../hooks/use-manager');
// A laptop-sized window: the panel is laid out for it, with the log as a table.
jest.mock('@/hooks/use-breakpoint', () => ({
  useBreakpoint: () => ({
    breakpoint: 'expanded',
    width: 1280,
    isCompact: false,
    atLeast: () => true,
  }),
  useResponsiveValue: (values: { compact: unknown; expanded?: unknown }) =>
    values.expanded ?? values.compact,
}));

const DESKTOP = {
  frame: { x: 0, y: 0, width: 1280, height: 800 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

beforeEach(() => {
  jest.mocked(useMe).mockReturnValue({
    isPending: false,
    isError: false,
    isSuccess: true,
    data: { role: 'manager' },
  } as unknown as ReturnType<typeof useMe>);

  jest.mocked(useRanking).mockReturnValue({
    isPending: false,
    isError: false,
    isSuccess: true,
    data: { period: '30d', items: [] },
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
                location: null,
              },
              provider: {
                id: '0192f3a1-0000-7000-8000-000000000001',
                displayName: 'Seu Joao',
                location: null,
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

describe('PanelScreen on a desktop window', () => {
  it('shows the exchange log as a table, with a column for each fact', async () => {
    await render(
      <SafeAreaProvider initialMetrics={DESKTOP}>
        <PanelScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByText('ESTADO')).toBeTruthy();
    expect(screen.getByText('PEDIDA POR')).toBeTruthy();
    expect(screen.getByText('Marcenaria')).toBeTruthy();
    // The phone's "Pedida por Clara" sentence is not used: the column header and the name say it.
    expect(screen.queryByText('Pedida por Clara')).toBeNull();
  });

  it('still offers the way into the notice board', async () => {
    await render(
      <SafeAreaProvider initialMetrics={DESKTOP}>
        <PanelScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByText('Gerenciar avisos')).toBeTruthy();
  });
});
