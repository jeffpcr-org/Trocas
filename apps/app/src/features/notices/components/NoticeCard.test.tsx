import { render, screen } from '@testing-library/react-native';
import type { Notice } from '@trocas/contract';
import { NoticeCard } from './NoticeCard';

const notice = (overrides: Partial<Notice> = {}): Notice => ({
  id: '0192f3a1-0000-7000-8000-000000000001',
  title: 'Obra no hall do bloco A',
  body: 'A obra acontece de segunda a sexta, das 9h às 17h.',
  status: 'published',
  publishedAt: '2026-10-14T12:00:00.000Z',
  unpublishedAt: null,
  authorName: 'Ana',
  createdAt: '2026-10-14T12:00:00.000Z',
  ...overrides,
});

describe('NoticeCard', () => {
  it('shows the title, the message and who signed it', async () => {
    await render(<NoticeCard notice={notice()} />);

    expect(screen.getByText('Obra no hall do bloco A')).toBeTruthy();
    expect(screen.getByText(/de segunda a sexta/)).toBeTruthy();
    expect(screen.getByText(/Por Ana/)).toBeTruthy();
  });

  it('does not show a status to residents, who only ever see live notices', async () => {
    await render(<NoticeCard notice={notice()} />);

    expect(screen.queryByText('No ar')).toBeNull();
    expect(screen.queryByText('Retirado')).toBeNull();
  });

  it('shows the manager whether a notice is up or taken down', async () => {
    await render(<NoticeCard notice={notice()} showStatus />);
    expect(screen.getByText('No ar')).toBeTruthy();

    await render(
      <NoticeCard
        notice={notice({ status: 'unpublished', unpublishedAt: '2026-10-15T12:00:00.000Z' })}
        showStatus
      />,
    );
    expect(screen.getByText('Retirado')).toBeTruthy();
  });

  it('renders what the manager typed as text, never as markup', async () => {
    await render(<NoticeCard notice={notice({ body: '<script>alert(1)</script> **negrito**' })} />);

    expect(screen.getByText('<script>alert(1)</script> **negrito**')).toBeTruthy();
  });
});
