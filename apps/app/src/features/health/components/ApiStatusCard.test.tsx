import { fireEvent, render, screen } from '@testing-library/react-native';
import { ApiStatusCard, type ApiStatusCardProps } from './ApiStatusCard';
import { DevModeBanner } from './DevModeBanner';

const base: ApiStatusCardProps = {
  health: undefined,
  isLoading: false,
  errorMessage: null,
  apiUrl: 'http://localhost:3333',
  isRefreshing: false,
  onRetry: () => undefined,
};

describe('ApiStatusCard', () => {
  it('shows the checking state while loading, without a retry button', async () => {
    await render(<ApiStatusCard {...base} isLoading />);
    expect(screen.getByText('Verificando conexão…')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows an online API with its database and identity mode', async () => {
    await render(
      <ApiStatusCard {...base} health={{ status: 'ok', database: 'ok', authMode: 'mock' }} />,
    );
    expect(screen.getByText('API online')).toBeTruthy();
    expect(screen.getByText('Conectado')).toBeTruthy();
    expect(screen.getByText('mock')).toBeTruthy();
  });

  it('shows a degraded API when the database is unreachable', async () => {
    await render(
      <ApiStatusCard
        {...base}
        health={{ status: 'degraded', database: 'unreachable', authMode: 'mock' }}
      />,
    );
    expect(screen.getByText('API com problemas')).toBeTruthy();
    expect(screen.getByText('Inacessível')).toBeTruthy();
  });

  it('shows the error message and retries on press', async () => {
    const onRetry = jest.fn();
    await render(<ApiStatusCard {...base} errorMessage="Sem conexão." onRetry={onRetry} />);
    expect(screen.getByText('API indisponível')).toBeTruthy();
    expect(screen.getByText('Sem conexão.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('DevModeBanner', () => {
  it('labels the mocked identity in visible text when the API reports mock', async () => {
    await render(<DevModeBanner authMode="mock" />);
    expect(screen.getByText('Ferramenta de desenvolvimento')).toBeTruthy();
  });

  it.each([['platform' as const], [undefined]])('renders nothing for %s', async (authMode) => {
    await render(<DevModeBanner authMode={authMode} />);
    expect(screen.queryByText('Ferramenta de desenvolvimento')).toBeNull();
  });
});
