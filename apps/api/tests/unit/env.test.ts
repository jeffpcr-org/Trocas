import { describe, expect, it } from 'vitest';
import { buildPostgresConnectionString, type DatabaseConfig } from '../../src/bootstrap/env.js';

/**
 * The connection string is assembled with the URL API rather than by concatenation.
 *
 * That is not tidiness. A value containing `@`, `:`, `/`, `#` or `?` spliced into a URL by hand does
 * not fail — it produces a *valid* URL that points somewhere else, and the error you get is a
 * connection refused to a host you never configured. These tests pin the encoding down.
 */
const config = (overrides: Partial<DatabaseConfig> = {}): DatabaseConfig => ({
  host: 'localhost',
  port: 5433,
  user: 'trocas_dev',
  password: 'placeholder-for-tests',
  database: 'trocas',
  testDatabase: 'trocas_test',
  ...overrides,
});

describe('the PostgreSQL connection string', () => {
  it('addresses the configured host, port and database', () => {
    const url = new URL(buildPostgresConnectionString(config()));

    expect(url.protocol).toBe('postgresql:');
    expect(url.hostname).toBe('localhost');
    expect(url.port).toBe('5433');
    expect(url.pathname).toBe('/trocas');
    expect(url.searchParams.get('schema')).toBe('public');
  });

  it('percent-encodes characters that would otherwise change where the URL points', () => {
    // Every one of these is a URL delimiter. Concatenated by hand, the `@` alone would make everything
    // before it the userinfo and everything after it the host.
    const reservedCharacters = 'a:b@c/d#e?f';
    const url = new URL(buildPostgresConnectionString(config({ password: reservedCharacters })));

    expect(url.hostname).toBe('localhost');
    expect(decodeURIComponent(url.password)).toBe(reservedCharacters);
  });

  it('can be pointed at another database without touching the rest', () => {
    const url = new URL(buildPostgresConnectionString(config(), 'trocas_test'));

    expect(url.pathname).toBe('/trocas_test');
    expect(url.hostname).toBe('localhost');
  });
});
