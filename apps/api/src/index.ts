import process from 'node:process';
import { loadAppConfig } from './bootstrap/env.js';
import { buildServer } from './server.js';

/**
 * Entry point.
 *
 * Configuration is validated, then the identity mode is checked, then the port opens — in that order.
 * A configuration problem is reported as a message and a non-zero exit, without a stack trace: the
 * stack would say where the check lives, and what the reader needs is which variable is wrong.
 */
async function main(): Promise<void> {
  const config = loadAppConfig();
  const { app, database } = await buildServer({ config });

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info({ signal }, 'shutting down');
    try {
      // Stop accepting connections and let in-flight requests finish before the pool closes under
      // them — otherwise a request that was mid-transaction fails for a reason nobody can reproduce.
      await app.close();
      await database.$disconnect();
      process.exit(0);
    } catch (error) {
      app.log.error({ err: error }, 'shutdown failed');
      process.exit(1);
    }
  };

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => {
      void shutdown(signal);
    });
  }

  await app.listen({ port: config.port, host: config.host });

  app.log.info(
    { authMode: config.authMode, nodeEnv: config.nodeEnv },
    config.authMode === 'mock'
      ? 'API ready — identity is MOCKED: any caller can act as any seeded user'
      : 'API ready',
  );
}

main().catch((error: unknown) => {
  // A configuration error already explains itself; printing a stack on top would bury the message.
  const isConfigurationError =
    error instanceof Error &&
    (error.name === 'ConfigurationError' || error.message.startsWith('Refusing to start'));

  if (isConfigurationError) {
    process.stderr.write(`${error.message}\n`);
  } else {
    process.stderr.write(`${String(error instanceof Error ? error.stack : error)}\n`);
  }

  process.exitCode = 1;
});
