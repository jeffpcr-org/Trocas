# Trocas

Neighbour-to-neighbour service exchange for condominiums, where the currency is **reputation, not
money**. Residents offer and request skills on a board; the building manager gets visibility, an
announcement channel and the tools to mediate a conflict.

Trocas is a **module embedded in a condominium management platform**, not a standalone product.
That single fact shapes the architecture: identity is inherited, not built — there is no sign-up
and no login. The host platform hands over a user who is already validated, already attached to a
condominium and a unit, and already has a role. In this project the host platform is simulated by
two CSV files under [`data/`](data).

| Document                                                   | What it answers                                     |
| :--------------------------------------------------------- | :-------------------------------------------------- |
| [docs/one-pager.md](docs/one-pager.md)                     | Why this exists, for whom, what success looks like  |
| [docs/documentacao.md](docs/documentacao.md)               | Scope, requirements, business rules, domain model   |
| [docs/rfc-001-arquitetura.md](docs/rfc-001-arquitetura.md) | Architecture and the decisions behind it            |
| [docs/plano-sprint-1.md](docs/plano-sprint-1.md)           | Sprint 1 plan                                       |
| [docs/glossary.md](docs/glossary.md)                       | Portuguese documents ↔ English identifiers          |
| [CONTRIBUTING.md](CONTRIBUTING.md)                         | Branching model, pull requests, the rules that bind |

---

## Stack

| Layer      | Choice                                                        | RFC    |
| :--------- | :------------------------------------------------------------ | :----- |
| API        | Node.js 24 · TypeScript · Fastify 5                           | D3     |
| Database   | PostgreSQL 18 · Prisma 7                                      | D4     |
| Validation | Zod, at every edge                                            | D7     |
| Tests      | Vitest (API) · Jest + Testing Library (app)                   | §15    |
| App + Web  | Expo SDK 57 · React Native · Expo Router · `react-native-web` | D5, D6 |
| Data layer | TanStack Query, responses validated by `@trocas/contract`     | D7     |

---

## Getting started

You need [Node.js 24](https://nodejs.org) (`nvm use` picks it up from `.nvmrc`) and Docker.

```bash
git clone https://github.com/jeffpcr-org/Trocas.git
cd Trocas
npm install
```

Create your environment file and fill in the placeholders:

```bash
cp .env.example .env
```

Generate a local database password rather than inventing one:

```bash
node -e "console.log(require('node:crypto').randomBytes(24).toString('base64url'))"
```

Put that value in `POSTGRES_PASSWORD`, choose a `POSTGRES_USER`, then bring everything up:

```bash
npm run db:up
npm run db:migrate
npm run db:seed
npm run dev
```

The API is on <http://localhost:3333>. Check it:

```bash
curl -s localhost:3333/health
```

```json
{ "status": "ok", "database": "ok", "authMode": "mock" }
```

`authMode: "mock"` is what tells the clients to render the seed-user selector. If it ever says
anything else, the selector disappears — that is the point.

### The app (phone and browser)

With the API running, in a second terminal:

```bash
cp apps/app/.env.example apps/app/.env
npm run dev --workspace @trocas/app
```

Press `w` to open it in the browser, or scan the QR code with [Expo Go](https://expo.dev/go) on
your phone. A phone cannot reach `localhost` on your machine — see
[apps/app/README.md](apps/app/README.md#pointing-the-app-at-the-api) for the address to use, and for
the app's folder structure and conventions.

> Anything in this list that does not work on your machine is a bug in this README. Fix it in the
> pull request you are already working on: the Definition of Done for the scaffold is that **another
> team member** can get from clone to a running API using only this section.

---

## Acting as someone

There is no login. In `mock` mode the API takes the session from two request headers, and the seeded
users come straight from the CSVs:

```bash
curl -s localhost:3333/api/v1/me \
  -H 'X-Trocas-Dev-User: usr_clara' \
  -H 'X-Trocas-Dev-Condominium: condo_torres_60' | jq
```

Both headers are required, and that is not an accident. The same `usr_clara` exists in **both**
seeded condominiums — the mock data reuses user ids across tenants — so a single header would be
ambiguous, and resolving an ambiguous identity to "probably the first one" is how a tenant leak
starts. The API answers `401` instead.

List the users you can act as:

```bash
curl -s localhost:3333/api/v1/dev/seed-users | jq
```

That route exists **only** when `TROCAS_AUTH_MODE=mock`. In any other mode it is not registered at
all, so there is nothing to forget to protect.

### The two condominiums

| `condominiumId`   | Name                          | Layout         | Units | Users |
| :---------------- | :---------------------------- | :------------- | ----: | ----: |
| `condo_torres_60` | Condomínio Vertical Horizonte | Towers A, B, C |    60 |    60 |
| `condo_ruas_60`   | Residencial Jardins do Sol    | Acácias, Ipês  |    60 |    60 |

Both are always seeded. One tenant cannot demonstrate isolation, and isolation that is not
demonstrated is isolation that does not exist.

| Persona  | `X-Trocas-Dev-User` | Role     |
| :------- | :------------------ | :------- |
| Clara    | `usr_clara`         | resident |
| Seu João | `usr_joao`          | resident |
| Bruno    | `usr_bruno`         | resident |
| Ana      | `usr_ana`           | manager  |

Try the thing the demo is really about:

```bash
# Clara, in the towers, looks up a resident of the streets condominium.
curl -s -o /dev/null -w '%{http_code}\n' \
  localhost:3333/api/v1/residents/<an-id-from-condo_ruas_60> \
  -H 'X-Trocas-Dev-User: usr_clara' \
  -H 'X-Trocas-Dev-Condominium: condo_torres_60'
# 404
```

`404`, not `403`: a `403` would confirm that the id exists somewhere in the system.

---

## Commands

| Command                      | What it does                                         |
| :--------------------------- | :--------------------------------------------------- |
| `npm run dev`                | API with reload on change                            |
| `npm run dev -w @trocas/app` | Expo dev server for the app (phone and browser)      |
| `npm run build`              | Compiles the contract package and the API            |
| `npm start`                  | Runs the compiled build                              |
| `npm run verify`             | Everything CI runs: format, lint, types, tests       |
| `npm test`                   | Unit and integration suites                          |
| `npm run test:unit`          | Unit suite only — no database needed                 |
| `npm run test:integration`   | Integration and cross-tenant suites                  |
| `npm run db:up`              | Starts PostgreSQL                                    |
| `npm run db:down`            | Stops it, keeping the data                           |
| `npm run db:migrate`         | Creates and applies a migration from schema changes  |
| `npm run db:seed`            | Imports both condominiums; safe to re-run            |
| `npm run db:reset`           | Drops, re-migrates and re-seeds. Destroys local data |
| `npm run db:studio`          | Opens Prisma Studio to browse the database           |

---

## Layout

```
Trocas/
├── apps/
│   ├── app/                  # Expo client: Android, iOS and web from one codebase
│   └── api/                  # the whole server — one deployable unit
│       ├── prisma/           # schema, migrations, seed
│       ├── src/
│       │   ├── bootstrap/    # env validation, auth-mode guard
│       │   ├── session/      # the identity port: mock and platform
│       │   ├── domain/       # business rules — authorisation lives here
│       │   ├── routes/       # HTTP edge: schema, then delegate
│       │   ├── output/       # allowlist DTOs
│       │   ├── http/         # validation, error mapping, route registry
│       │   └── infra/        # database, logging, audit
│       └── tests/
├── packages/
│   └── contract/             # Zod schemas and the types derived from them
├── data/                     # the two mock condominiums
├── docs/
├── infra/postgres/init/      # creates the test database on first start
└── .github/workflows/        # CI
```

### Why a monorepo for a monolith

The API is **one deployable unit** — one process, one database, no service mesh (RFC-001 N4). The
monorepo exists for a different reason: the contract between the API and the clients changes every
sprint, and in separate repositories that becomes version coordination instead of a commit. A
breaking change in `packages/contract` surfaces as a compile error in the clients on the same pull
request.

The repository layout is deliberately not a hosting constraint:

- `apps/api` builds to a self-contained `dist/` with `packages/contract` compiled in, so the
  deployment artefact carries no workspace links.
- `apps/api/Dockerfile` builds from the repository root and produces an image with only the API's
  production dependencies. Nothing about the clients is in it.
- Configuration is entirely environment variables (RFC-001 D9), so the same build runs locally and
  on a host without a code change.

Adding the app changed none of that: the image's production install still pulls only the API's
dependencies, with nothing from Expo or React Native in it.

---

## When something breaks

**`Recusando iniciar` / `Refusing to start` on boot.** Read the message: it names the variable. The
API validates its configuration before opening a port, so a missing or invalid value stops it here
rather than causing a strange failure on request 400.

**`TROCAS_AUTH_MODE=mock` with `NODE_ENV=production` refuses to boot.** Working as intended. The
seed-user header lets any caller become any user; there is no configuration in which that belongs in
production.

**`docker compose up` complains that `POSTGRES_PASSWORD` is not set.** Your `.env` still has the
`<PLACEHOLDER>` in it. There is no default on purpose — a default password in a repository is the
same password on every machine in the team.

**Port 5433 already in use.** Change `POSTGRES_PORT` in `.env`. The compose file binds to
`127.0.0.1` only, so nothing on your network can reach the database either way.

**The first variable in `.env` is "missing" and the rest are fine.** Your `.env` has a UTF-8
byte-order mark at the start, so the first variable's _name_ carries three invisible bytes. PowerShell
5.1's `Set-Content -Encoding utf8` adds one, and so does Notepad. The API detects this and tells you
the fix; it is:

```bash
node -e "const f='.env',s=require('node:fs');s.writeFileSync(f,s.readFileSync(f,'utf8').replace(/^﻿/,''))"
```

**Integration tests fail to connect.** They use `POSTGRES_TEST_DB`, created by the init script the
first time the volume is initialised. If you created the volume before that script existed:
`npm run db:down && docker volume rm trocas-postgres-data && npm run db:up`.

**`npm test` stops and asks for consent.** Prisma refuses destructive commands when it detects an AI
coding agent driving them, and the integration suite resets its database. That is the guard working:
read what it intends to do, confirm the target is `POSTGRES_TEST_DB`, and allow it for that run only.
Running the tests yourself never triggers it.
