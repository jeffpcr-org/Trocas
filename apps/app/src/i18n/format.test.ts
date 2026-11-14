import { formatAverage, formatDateTime, formatReputation, initials } from './format';

describe('formatReputation (RN16)', () => {
  it('says there are no reviews instead of showing a zero', () => {
    expect(formatReputation({ average: null, total: 0, state: 'no_reviews' })).toBe(
      'Sem avaliações',
    );
  });

  it('calls one or two reviews a reputation still forming, without a number', () => {
    expect(formatReputation({ average: 5, total: 1, state: 'forming' })).toBe(
      'Reputação em formação',
    );
    expect(formatReputation({ average: 4.5, total: 2, state: 'forming' })).toBe(
      'Reputação em formação',
    );
  });

  it('shows the average and the volume once it is established', () => {
    expect(formatReputation({ average: 4.8, total: 12, state: 'established' })).toBe(
      '4,8 · 12 avaliações',
    );
  });
});

describe('formatAverage', () => {
  it('uses a decimal comma and one decimal place', () => {
    expect(formatAverage(4.7)).toBe('4,7');
    expect(formatAverage(5)).toBe('5,0');
  });

  it('is empty without reviews, never "0,0"', () => {
    expect(formatAverage(null)).toBe('');
  });
});

describe('initials', () => {
  it('takes the first and the last name', () => {
    expect(initials('Seu Joao')).toBe('SJ');
    expect(initials('Maria da Silva Souza')).toBe('MS');
  });

  it('works for a single name and for stray whitespace', () => {
    expect(initials('Clara')).toBe('C');
    expect(initials('  ana   souza ')).toBe('AS');
  });

  it('does not fail on an empty name', () => {
    expect(initials('')).toBe('?');
  });
});

describe('formatDateTime', () => {
  it('renders in pt-BR and mentions the time', () => {
    const text = formatDateTime('2026-10-23T13:00:00.000Z');
    expect(text.length).toBeGreaterThan(0);
    // The hour is present whatever the test machine's time zone is.
    expect(text).toMatch(/\d{2}:\d{2}/);
  });
});
