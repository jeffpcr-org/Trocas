import { parseConfig } from './env';

describe('parseConfig', () => {
  it('accepts an API origin', () => {
    expect(parseConfig({ apiUrl: 'http://localhost:3333' }, true).apiUrl.origin).toBe(
      'http://localhost:3333',
    );
  });

  it.each([
    ['missing', undefined],
    ['not a URL', 'localhost:3333'],
    ['another scheme', 'ftp://example.com'],
    ['a path', 'https://api.example.com/v1'],
    ['a query', 'https://api.example.com/?x=1'],
    ['credentials', 'https://user:pass@api.example.com'],
  ])('refuses %s', (_label, apiUrl) => {
    expect(() => parseConfig({ apiUrl }, true)).toThrow(/EXPO_PUBLIC_API_URL/);
  });

  it('allows plain http to a LAN address during development only', () => {
    expect(() => parseConfig({ apiUrl: 'http://192.168.0.10:3333' }, true)).not.toThrow();
    expect(() => parseConfig({ apiUrl: 'http://192.168.0.10:3333' }, false)).toThrow(/plain http/);
  });

  it('allows http to localhost and https anywhere in a release build', () => {
    expect(() => parseConfig({ apiUrl: 'http://localhost:3333' }, false)).not.toThrow();
    expect(() => parseConfig({ apiUrl: 'https://api.example.com' }, false)).not.toThrow();
  });
});
