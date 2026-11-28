import { z } from 'zod';

/**
 * The app's configuration, read and validated in one place.
 *
 * Every value here is PUBLIC: Expo inlines `EXPO_PUBLIC_*` variables into the bundle at build time,
 * where anyone holding the app can read them. Nothing secret may ever be configured this way — the
 * API is where secrets live, and the app holds none.
 *
 * The variables must be read with literal dot access (`process.env.EXPO_PUBLIC_API_URL`). Expo finds
 * them by pattern at build time; destructuring or bracket access leaves them undefined in the bundle.
 * That is also why the tsconfig does not enable `noPropertyAccessFromIndexSignature`.
 */

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

const apiUrlSchema = z
  .url({ protocol: /^https?$/, error: 'must be an http(s) URL' })
  .transform((value) => new URL(value))
  .refine((url) => url.pathname === '/' && url.search === '' && url.hash === '', {
    error: 'must be the API origin only, with no path, query or fragment',
  })
  .refine((url) => url.username === '' && url.password === '', {
    // A credential in a URL ends up in logs and crash reports, and in a client it is public anyway.
    error: 'must not carry credentials',
  });

export interface AppConfig {
  /** Origin of the Trocas API, e.g. `http://localhost:3333`. */
  readonly apiUrl: URL;
}

/**
 * Exported for the tests. The app itself uses `config` below, which is computed once at startup.
 *
 * `isDevelopment` decides whether plain http to a non-local host is tolerated: in a development
 * session a phone reaches the API by LAN IP over http, which is fine on the developer's own network
 * and wrong for anything that ships, where it would expose every request to whoever shares the
 * network.
 */
export function parseConfig(raw: { apiUrl: unknown }, isDevelopment: boolean): AppConfig {
  const result = apiUrlSchema.safeParse(raw.apiUrl);
  if (!result.success) {
    throw new Error(
      `Invalid EXPO_PUBLIC_API_URL: ${result.error.issues[0]?.message ?? 'missing'}. ` +
        'Copy apps/app/.env.example to apps/app/.env and set it.',
    );
  }

  const apiUrl = result.data;
  if (!isDevelopment && apiUrl.protocol === 'http:' && !LOCAL_HOSTS.has(apiUrl.hostname)) {
    throw new Error(
      'Refusing to start: EXPO_PUBLIC_API_URL uses plain http in a release build. ' +
        'Use https, or http only against localhost.',
    );
  }

  return { apiUrl };
}

// Fails at startup, before the first screen renders, rather than on the first request. An app that
// points nowhere should say so immediately and in words, not show an empty list.
//
// Typed `unknown` on purpose: whatever the build inlined here is untrusted until the schema says
// otherwise, and a type annotation claiming `string` would be a promise nobody checked.
const rawApiUrl: unknown = process.env.EXPO_PUBLIC_API_URL;
export const config: AppConfig = parseConfig({ apiUrl: rawApiUrl }, __DEV__);
