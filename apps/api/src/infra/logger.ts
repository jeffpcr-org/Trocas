import { createRequire } from 'node:module';
import type { FastifyServerOptions } from 'fastify';
import type { AppConfig } from '../bootstrap/env.js';

/**
 * Structured logging (NF12).
 *
 * The rule is: log the **event**, never the data the event carries. `review_created` with an exchange
 * id and a score is useful; the comment the resident wrote is not ours to copy into a second place
 * with different access rules and a different retention period. The same goes for chat bodies, e-mail
 * addresses, and the value of the identity header.
 *
 * Request bodies are never logged — not redacted, *not logged at all*. Redaction works from a list of
 * field names, and the field added next month will not be on that list. The `redact` paths below are
 * the second line of defence, not the first.
 *
 * Returned as pino options rather than as a pino instance so Fastify builds the logger itself. That
 * keeps the Fastify instance at its default type, which in turn keeps every route signature simple.
 */
const REDACTED_PATHS = [
  'req.headers',
  'request.headers',
  'headers',
  'body',
  'req.body',
  'res.headers',
  '*.password',
  '*.email',
  '*.token',
  '*.authorization',
  'password',
  'email',
  'DATABASE_URL',
];

type LoggerOptions = Exclude<FastifyServerOptions['logger'], boolean | undefined>;

/**
 * True only when pino-pretty can actually be loaded.
 *
 * It is a development dependency, so it is absent from a production install — including from the
 * container image, which is built with `--omit=dev`. Asking pino for a transport that is not there
 * throws while the logger is being constructed, which happens before the server exists and therefore
 * takes the whole process down at boot.
 *
 * Tying the transport to NODE_ENV alone made the API unstartable with NODE_ENV=development in any
 * environment where the package had not been installed. The presentation of a log line must not be
 * able to stop the service: if the pretty printer is missing, log JSON.
 */
function prettyPrinterIsAvailable(): boolean {
  try {
    createRequire(import.meta.url).resolve('pino-pretty');
    return true;
  } catch {
    return false;
  }
}

export function createLoggerOptions(
  config: Pick<AppConfig, 'logLevel' | 'nodeEnv'>,
): LoggerOptions {
  const pretty =
    config.nodeEnv === 'development' && prettyPrinterIsAvailable()
      ? {
          transport: {
            target: 'pino-pretty',
            options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
          },
        }
      : {};

  return {
    level: config.logLevel,
    redact: { paths: REDACTED_PATHS, censor: '[redacted]', remove: false },
    base: { service: 'trocas-api' },
    ...pretty,
  };
}
