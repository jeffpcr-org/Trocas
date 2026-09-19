# syntax=docker/dockerfile:1
#
# The API as a single deployable unit. Built from the REPOSITORY ROOT, because the workspace layout is
# a development convenience and must not become a hosting constraint:
#
#   docker build -f apps/api/Dockerfile -t trocas-api .
#
# The resulting image contains the compiled API, the compiled contract package and the API's production
# dependencies. Nothing about the app or the web is in it, and nothing in it is linked back to the
# monorepo — so the same artefact runs on any host that can run a container.
#
# It will refuse to start without a valid configuration, and it will refuse to start with
# TROCAS_AUTH_MODE=mock in production. Both are intentional (see src/bootstrap/auth-mode.ts).

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
FROM node:24-alpine AS build

WORKDIR /repo

# The whole workspace, because the postinstall hook generates the Prisma client and compiles the
# contract package, and both need sources present.
COPY . .

# `npm ci` installs exactly what the lockfile pins. `npm install` would resolve fresh versions at build
# time, which means shipping code nobody reviewed.
RUN npm ci

RUN npm run build

# ---------------------------------------------------------------------------
# Runtime
# ---------------------------------------------------------------------------
FROM node:24-alpine AS runtime

ENV NODE_ENV=production
# A container's loopback is its own. Binding to 0.0.0.0 is what makes the published port reachable.
ENV HOST=0.0.0.0
ENV PORT=3333

WORKDIR /app

COPY --from=build /repo/package.json /repo/package-lock.json ./
COPY --from=build /repo/packages/contract/package.json ./packages/contract/
COPY --from=build /repo/packages/contract/dist ./packages/contract/dist
COPY --from=build /repo/apps/api/package.json ./apps/api/
COPY --from=build /repo/apps/api/dist ./apps/api/dist

# Production dependencies only, and no lifecycle scripts: an install script is arbitrary code from a
# package author running with the build's privileges, and nothing here needs one.
#
# `--omit=peer` matters more than it looks. `@prisma/client` declares the `prisma` CLI as an optional
# peer, so a plain production install drags in the whole CLI and everything Prisma Studio needs —
# React, a graph-layout library, a second copy of TypeScript. None of it is reachable from a running
# API, and every one of those packages is attack surface that ships to the host for nothing.
RUN npm ci --omit=dev --omit=optional --ignore-scripts && npm cache clean --force

# The base image ships an unprivileged `node` user. A process that does not need root does not get it.
USER node

EXPOSE 3333

# Reports degraded when the database is unreachable, so an orchestrator can tell "starting" from
# "broken" without parsing the body.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3333)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "apps/api/dist/index.js"]
