/**
 * The contract between the API and its clients.
 *
 * Everything here is a Zod schema plus the type inferred from it, so there is exactly one
 * definition of each shape. The API validates against these schemas at its edge; the clients
 * derive their types from the same objects. A breaking change therefore shows up as a compile
 * error in the clients on the same pull request, not as a bug found in the sprint review.
 *
 * This package knows nothing about HTTP, Prisma or Fastify, and must stay that way — it is
 * imported by a React Native app that cannot load server code.
 */

export * from './common.js';
export * from './errors.js';
export * from './session.js';
export * from './health.js';
export * from './profile.js';
export * from './residents.js';
export * from './categories.js';
export * from './listings.js';
export * from './exchanges.js';
export * from './notices.js';
export * from './manager.js';
export * from './block-windows.js';
export * from './disputes.js';
export * from './notifications.js';
export * from './reports.js';
export * from './dev.js';
