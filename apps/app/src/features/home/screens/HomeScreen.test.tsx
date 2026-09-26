import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useHealth } from '@/features/health/hooks/use-health';
import { HomeScreen } from './HomeScreen';

jest.mock('@/features/health/hooks/use-health');
const mockUseHealth = jest.mocked(useHealth);

const PHONE = {
  frame: { x: 0, y: 0, width: 375, height: 812 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function renderHome(state: Partial<ReturnType<typeof useHealth>>) {
  mockUseHealth.mockReturnValue({
    data: undefined,
    error: null,
    isError: false,
    isPending: false,
    isRefetching: false,
    refetch: jest.fn(),
    ...state,
  } as unknown as ReturnType<typeof useHealth>);
  return render(
    // Without initial metrics the provider waits for a native layout pass that never comes in Jest,
    // and renders nothing.
    <SafeAreaProvider initialMetrics={PHONE}>
      <HomeScreen />
    </SafeAreaProvider>,
  );
}

describe('HomeScreen', () => {
  it('shows the API state and the development banner while the API reports mock', async () => {
    await renderHome({ data: { status: 'ok', database: 'ok', authMode: 'mock' } });
    expect(screen.getByText('API online')).toBeTruthy();
    expect(screen.getByText('Ferramenta de desenvolvimento')).toBeTruthy();
  });

  it('drops the last good answer once a refresh fails, instead of showing it as current', async () => {
    // React Query keeps `data` from the previous success alongside the new error.
    await renderHome({
      data: { status: 'ok', database: 'ok', authMode: 'mock' },
      isError: true,
      error: new Error('offline'),
    });
    expect(screen.getByText('API indisponível')).toBeTruthy();
    expect(screen.queryByText('Conectado')).toBeNull();
    expect(screen.queryByText('Ferramenta de desenvolvimento')).toBeNull();
  });
});
