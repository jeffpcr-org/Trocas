import { render, screen } from '@testing-library/react-native';
import { Icon } from './Icon';
import { Logo } from './Logo';

describe('Logo', () => {
  it('is announced once, as the app name, not as a drawing and a word', async () => {
    await render(<Logo />);

    expect(screen.getByLabelText('Trocas')).toBeTruthy();
  });

  it('writes the word in lower case, as in the prototype', async () => {
    await render(<Logo />);

    expect(screen.getByText('trocas')).toBeTruthy();
  });

  it('can show the mark alone', async () => {
    await render(<Logo markOnly />);

    expect(screen.queryByText('trocas')).toBeNull();
    expect(screen.getByLabelText('Trocas')).toBeTruthy();
  });

  it('has a large size for a welcome screen', async () => {
    await render(<Logo size="large" />);

    expect(screen.getByText('trocas')).toBeTruthy();
  });
});

describe('Icon', () => {
  it.each(['grid', 'swap', 'mega', 'panel', 'user'] as const)(
    'draws the %s icon without announcing anything',
    async (name) => {
      await render(<Icon name={name} color="#2F5D4A" />);

      // Decorative: the tab's label carries the meaning.
      expect(screen.queryByRole('image')).toBeNull();
    },
  );
});
