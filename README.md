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

## Running it on your machine

The API is not hosted yet, so everything runs locally: PostgreSQL in Docker, the API and the app
natively on your machine. From a fresh clone to the app on your screen takes about ten minutes.

Commands are shown for **PowerShell (Windows)** and **bash/zsh (macOS, Linux, Git Bash)** where
they differ. Everything else is the same on every system. Run all of them from the repository root
unless a step says otherwise.

### 1. Install the prerequisites

| Tool                                                              | Version                  | Check with      |
| :---------------------------------------------------------------- | :----------------------- | :-------------- |
| [Git](https://git-scm.com)                                        | any                      | `git --version` |
| [Node.js](https://nodejs.org)                                     | **24.x**                 | `node -v`       |
| npm                                                               | 11+ (comes with Node 24) | `npm -v`        |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | any recent               | `docker info`   |
| [Expo Go](https://expo.dev/go) on your phone — _optional_         | latest                   | —               |

Node must be **24**, the version CI uses. On another major npm only prints an `EBADENGINE` warning
and carries on, and things then break in less obvious ways later. With a version manager
([nvm](https://github.com/nvm-sh/nvm) on macOS/Linux, [nvm-windows](https://github.com/coreybutler/nvm-windows)
on Windows), `nvm install 24` then `nvm use 24` does it; the repository's `.nvmrc` says `24`.

**Docker Desktop has to be open** (whale icon in the tray / menu bar) before step 4. If `docker info`
prints an error about a pipe or socket, it is not running yet.

### 2. Clone and install

```bash
git clone https://github.com/jeffpcr-org/Trocas.git
cd Trocas
npm install
```

`npm install` also compiles `packages/contract` and generates the Prisma client, so it takes a
minute. An `allow-scripts` warning at the end is expected and harmless — see
[CONTRIBUTING.md](CONTRIBUTING.md#two-tools-that-will-interrupt-you).

### 3. Create the API configuration

Copy the example file:

```powershell
# PowerShell
Copy-Item .env.example .env
```

```bash
# bash / zsh
cp .env.example .env
```

Generate a password for your local database:

```bash
node -e "console.log(require('node:crypto').randomBytes(24).toString('base64url'))"
```

Open `.env` in your editor and replace the two placeholders:

```dotenv
POSTGRES_USER=trocas
POSTGRES_PASSWORD=<paste the value the command above printed>
```

Leave everything else as it is. These values only exist on your machine: `.env` is git-ignored, and
nothing in the repository has a default password to fall back on.

> **Windows:** save `.env` as plain UTF-8 **without BOM** (VS Code's default). Notepad and
> PowerShell's `Set-Content` add a BOM, which makes the API report the first variable as missing —
> the fix is under [When something breaks](#when-something-breaks).

### 4. Start PostgreSQL

```bash
npm run db:up
```

This starts PostgreSQL 18 in a container on port **5433** (only reachable from your own machine),
and on the very first start creates two databases: `trocas` for development and `trocas_test` for
the integration tests. The command waits until the database is healthy.

### 5. Create the tables and load the two condominiums

```bash
npm run db:migrate:deploy
npm run db:seed
```

`db:migrate:deploy` applies the migrations that are committed in the repository — it never creates
new ones and never asks questions, which is what you want on a fresh clone. `db:seed` imports the two
mock condominiums (120 residents) from `data/`; running it again changes nothing.

### 6. Start the API

```bash
npm run dev
```

Leave this terminal open — the API reloads by itself when you edit its code. Check it from another
terminal, or open <http://localhost:3333/health> in the browser:

```powershell
# PowerShell — use curl.exe; plain `curl` is an alias for something else there
curl.exe -s localhost:3333/health
```

```bash
# bash / zsh
curl -s localhost:3333/health
```

```json
{ "status": "ok", "database": "ok", "authMode": "mock" }
```

`authMode: "mock"` is what tells the clients to render the seed-user selector. If it ever says
anything else, the selector disappears — that is the point.

#### Alternative: the API in Docker

Steps 4 to 6 can be replaced by one command, which builds the API into an image and runs it next to
PostgreSQL. This is the setup to use for a demo, and the one the Android app expects:

```bash
npm run stack:up
```

It starts PostgreSQL, applies the migrations, seeds both condominiums **and a demo board** (listings,
exchanges, chat and reviews for the four personas), then starts the API on `127.0.0.1:3333`. Every step
is idempotent, so running it again is safe. The first run downloads the Node image and installs the
dependencies inside the image, which takes a few minutes. Set `SEED_DEMO=false` in `.env` to skip the
demo board.

|                      |                                        |
| :------------------- | :------------------------------------- |
| `npm run stack:up`   | Builds and starts PostgreSQL + the API |
| `npm run stack:logs` | Follows the API's log                  |
| `npm run stack:down` | Stops both (the data is kept)          |

The container runs with `NODE_ENV=development` and the mocked identity, because this project has no
platform integration and the API refuses mock mode under `production`. For the same reason the port is
published to the loopback interface only: anyone who can reach it can act as any resident.

To load the demo board into a database you started with `npm run db:up` instead:

```bash
npm run db:seed:demo
```

### 7. Start the app

In a **second terminal**, create the app's configuration and start Expo:

```powershell
# PowerShell
Copy-Item apps/app/.env.example apps/app/.env
npm run dev --workspace @trocas/app
```

```bash
# bash / zsh
cp apps/app/.env.example apps/app/.env
npm run dev --workspace @trocas/app
```

When Expo shows its QR code:

- press **`w`** to open the app in your browser (<http://localhost:8081>);
- press **`a`** for an Android emulator, if you have Android Studio installed;
- or scan the QR code with **Expo Go** on your phone.

The start screen should say **API online**, with the database connected and a yellow
_Ferramenta de desenvolvimento_ banner. If it says _API indisponível_, the API from step 6 is not
running or the address is wrong.

**On a physical phone**, `localhost` means the phone itself, not your computer. Three changes, then
restart both the API and Expo:

1. In the root `.env`: `HOST=0.0.0.0`, so the API listens beyond your own machine.
2. In `apps/app/.env`: `EXPO_PUBLIC_API_URL=http://<your computer's LAN IP>:3333` — find the IP with
   `ipconfig` (Windows) or `ipconfig getifaddr en0` (macOS).
3. Phone and computer on the same Wi-Fi, and your firewall allowing port 3333.

Put `HOST` back to `127.0.0.1` when you are done: `0.0.0.0` exposes the API — mocked identity
included — to everyone on that network.

More on the app — folder structure, conventions, adding a screen — in
[apps/app/README.md](apps/app/README.md).

### 8. Run the tests

| Command                    | What it tests                                                            | Needs               |
| :------------------------- | :----------------------------------------------------------------------- | :------------------ |
| `npm run test:unit`        | API business rules and the app's components and client                   | nothing             |
| `npm run test:integration` | Every API route against a real database, cross-tenant isolation included | PostgreSQL (step 4) |
| `npm run test:perf`        | NF08 light load test only: the board and a profile, p95 under 500 ms     | PostgreSQL (step 4) |
| `npm test`                 | Everything above                                                         | PostgreSQL          |
| `npm run verify`           | Exactly what CI runs: formatting, lint, types, all tests                 | PostgreSQL          |

The integration suite **wipes and rebuilds `trocas_test` on every run** (`prisma migrate reset`),
so each run starts from the same known state. It refuses to run if `POSTGRES_TEST_DB` is unset or
equal to `POSTGRES_DB`, so your development data in `trocas` is never touched.

#### Performance (NF08)

`npm run test:perf` checks that the board and a profile answer in under 500 ms at the 95th
percentile with 60 units and 200 listings (`apps/api/tests/integration/performance-nf08.test.ts`).
It tops one condominium up to 200 active listings, starts the API on a real port and calls each
route 300 times over HTTP, 10 at a time, after a warm-up. It also runs inside `npm test`, so every
pull request checks it, and it prints a table like this one in the CI log:

| Route                       | p50   | p95   | max    |
| :-------------------------- | :---- | :---- | :----- |
| `GET /api/v1/listings`      | 45 ms | 69 ms | 143 ms |
| `GET /api/v1/residents/:id` | 35 ms | 54 ms | 60 ms  |

_Measured in CI (GitHub Actions `ubuntu-latest`, PostgreSQL 18 in Docker) on 25/11/2026. The test
runs against a local database, so it measures the application and its queries, not a network._

### Day to day

| Situation                                   | What to run                                                                                            |
| :------------------------------------------ | :----------------------------------------------------------------------------------------------------- |
| Starting work again                         | Open Docker Desktop → `npm run db:up` → `npm run dev` → (second terminal) `npm run dev -w @trocas/app` |
| After `git pull`                            | `npm install` then `npm run db:migrate:deploy` — others may have added dependencies or migrations      |
| You changed `apps/api/prisma/schema.prisma` | `npm run db:migrate` — creates a new migration; commit it                                              |
| Your local data is in a weird state         | `npm run db:reset` — drops, re-migrates and re-seeds `trocas`                                          |
| Done for the day                            | `Ctrl+C` in both terminals, then `npm run db:down` (data is kept)                                      |

> Anything in this section that does not work on your machine is a bug in this README. Fix it in the
> pull request you are already working on: the Definition of Done for the scaffold is that **another
> team member** can get from clone to a running app using only this section.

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

| Command                      | What it does                                           |
| :--------------------------- | :----------------------------------------------------- |
| `npm run dev`                | API with reload on change                              |
| `npm run dev -w @trocas/app` | Expo dev server for the app (phone and browser)        |
| `npm run build`              | Compiles the contract package and the API              |
| `npm start`                  | Runs the compiled build                                |
| `npm run verify`             | Everything CI runs: format, lint, types, tests         |
| `npm test`                   | Unit and integration suites                            |
| `npm run test:unit`          | Unit suite only — no database needed                   |
| `npm run test:integration`   | Integration and cross-tenant suites                    |
| `npm run test:perf`          | NF08 load test of the board and a profile              |
| `npm run db:up`              | Starts PostgreSQL                                      |
| `npm run db:down`            | Stops it, keeping the data                             |
| `npm run db:migrate:deploy`  | Applies the committed migrations — use after a pull    |
| `npm run db:migrate`         | Creates and applies a migration from schema changes    |
| `npm run db:seed`            | Imports both condominiums; safe to re-run              |
| `npm run db:seed:demo`       | Adds the demo board (listings, exchanges); re-runnable |
| `npm run stack:up`           | PostgreSQL + the API in Docker, migrated and seeded    |
| `npm run stack:down`         | Stops that stack, keeping the data                     |
| `npm run stack:logs`         | Follows the containerised API's log                    |
| `npm run db:reset`           | Drops, re-migrates and re-seeds. Destroys local data   |
| `npm run db:studio`          | Opens Prisma Studio to browse the database             |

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

**`failed to connect to the docker API` / `Cannot connect to the Docker daemon`.** Docker Desktop is
not running. Open it, wait for it to say it is running, and repeat the command.

**`EBADENGINE` / `Unsupported engine` warning during `npm install`.** You are not on Node 24. It is
only a warning, but do not ignore it: `nvm use 24`, then delete `node_modules` and install again.

**Port 3333 or 8081 already in use.** An API or Expo from an earlier session is still running —
often a leftover process after closing a terminal. Stop it, or change `PORT` in `.env` (and the port
in `apps/app/.env` to match).

**The app says _API indisponível_ but the API is running.** Check that `EXPO_PUBLIC_API_URL` in
`apps/app/.env` points at it, and restart Expo after changing that file — it is read when Expo starts.
In the browser, the page's origin must also be in `CORS_ALLOWED_ORIGINS` in the root `.env`
(`http://localhost:8081` is there by default).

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
