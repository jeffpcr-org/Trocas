# Contributing to Trocas

Everything in this repository is written in **English** — identifiers, comments, commit messages,
branch names, route paths and database columns. The product documents under `docs/` are in
Portuguese because they are the deliverables of the course; `docs/glossary.md` maps every domain
term in those documents to the identifier used in the code, so the two never drift apart.

The user-facing interface is pt-BR. That text lives in the clients, not in the API: the API
returns stable English error codes and the client decides what the person reads.

---

## Branching model

```
feat/12-listing-filters ──┐
fix/31-tenant-leak ───────┼──▶  development  ──▶  main
chore/8-ci-cache ─────────┘      (integration)     (releases / deploys)
                                                      ▲
                                    hotfix/44-… ───────┘
```

| Branch          | What it is                                                                       |
| :-------------- | :------------------------------------------------------------------------------- |
| `main`          | Release branch. Only ever receives `development`, a `release/*` or a `hotfix/*`. |
| `development`   | Where the sprint is integrated. Every feature branch targets this.               |
| `<type>/<slug>` | One issue, one branch, one pull request.                                         |

Nobody pushes to `main` or `development` directly. Both arrive through a pull request with CI
green, including the person who set the repository up.

### Branch names

```
<type>/<issue-number>-<short-slug>
```

`feat` · `fix` · `chore` · `docs` · `test` · `refactor` · `perf` · `ci` — plus `release/*` and
`hotfix/*`, which may target `main`.

```
feat/3-public-profile
fix/31-residents-missing-tenant-filter
chore/8-pin-ci-actions
```

The `Gitflow rules` check enforces the name and the target, so a pull request opened against the
wrong branch turns red immediately instead of being noticed at merge time.

### Commits

[Conventional commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `chore:`,
`test:`, `refactor:`, `perf:`, `ci:`. Write the subject in the imperative and in English.

```
feat: add public resident profile endpoint
fix: filter residents by session condominium
```

### Pull requests

- Target `development`.
- Reference the issue: `Closes #3`. The board moves on merge.
- Describe **what changes** and **how to verify** — commands a reviewer can paste.
- One approval from another team member, CI green, then merge.
- Prefer **squash merge** into `development` so the history stays one commit per issue.

---

## Releasing

A release is a pull request from `development` into `main`.

1. `development` is green and the sprint's Definition of Done is met.
2. Open the pull request `development → main`, titled `release: sprint <n>`.
3. Describe what is in it, referencing the issues that closed.
4. Merge, then tag: `git tag -a v0.<sprint>.0 -m 'Sprint <n>' && git push origin v0.<sprint>.0`.

A **hotfix** branches from `main`, targets `main`, and is merged back into `development`
immediately afterwards so the fix is not lost on the next release.

---

## What CI checks

Every pull request runs five independent jobs. All of them must pass.

| Job                      | What it does                                                      |
| :----------------------- | :---------------------------------------------------------------- |
| `Repository hygiene`     | Fails if a `.env`, key or certificate is tracked in Git           |
| `Format, lint and types` | Prettier, ESLint and `tsc`                                        |
| `Dependency advisories`  | `npm audit --audit-level=high`                                    |
| `Tests`                  | Migrations, seed, API unit and integration suites, app Jest suite |
| `Build`                  | Compiles the contract package and the API                         |
| `Gitflow rules`          | Branch name and pull request target                               |

Run the same set locally before pushing:

```bash
npm run verify
```

### When `Dependency advisories` blocks you

Upgrade if an upgrade exists. When the vulnerable package is a **transitive** dependency and its
parent pins an old version, force the patched version with an `overrides` entry in the root
`package.json` instead of accepting what npm suggests — `npm audit fix --force` is willing to
_downgrade_ a direct dependency by a major version to make a warning go away, which trades a
theoretical problem for a real one.

Two things about overrides that cost time if you do not know them:

- They are only applied when npm re-resolves the tree. A plain `npm install` over an existing
  lockfile silently keeps the old versions. Delete `package-lock.json` and `node_modules`, reinstall,
  and then check with `npm why <package>` that the override actually took.
- An override can move a transitive dependency across a major version, so **verify the parent still
  works** afterwards. `deepmerge-ts` is a dependency of `@prisma/config`; after forcing it to 8.x,
  `npm run db:migrate` was run to confirm the Prisma CLI still loads `prisma.config.ts`.

If no patched version exists, do not silence the audit — add a row below saying what the advisory is,
why it cannot reach us, and what would change that. An acknowledged exception is engineering; a
silent one is a vulnerability with the comment missing.

| Advisory                                                                                                                                                                      | Package                                                                      | Why it cannot reach us                                                                                                                                                                                                                                                                                                                                                                   | Revisit when                                                                                                                                     |
| :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| [GHSA-qr28-fpjm-wq7f](https://github.com/advisories/GHSA-qr28-fpjm-wq7f) and the older decode-uri-component DoS advisory — denial of service on crafted percent-encoded input | `decode-uri-component` 0.2.2, via `query-string` 7.1.3, via `expo-router` 57 | Client-only: it runs on the resident's own device when the app parses a URL or deep link, never in the API. The worst case is a crafted link freezing the app of whoever opens it. The patched release (0.5.1) is ESM-only and `query-string` 7 loads it with `require`, so an override would break routing; the supported fix is `expo-router` 58, which means the Expo SDK 58 upgrade. | Upgrading to Expo SDK 58. Until then `Dependency advisories` stays red for these three entries only — any other high finding is still a blocker. |

### Two tools that will interrupt you

Neither is a misconfiguration; both are working as intended.

- **npm withholds install scripts.** `npm install` prints an `allow-scripts` warning and skips the
  lifecycle scripts of some packages. An install script is arbitrary code from a package author
  running with your privileges, so npm now asks first. Nothing in this project needs one — the Prisma
  client is generated by our own `postinstall`, not by a dependency's.
- **Prisma refuses destructive commands for AI agents.** If you drive `npm test` or `npm run db:reset`
  through an AI coding agent, Prisma stops and demands explicit human consent before
  `migrate reset`, because that command destroys every row in the target database. Read what it is
  about to do, confirm the database is a development one, and only then allow it. Do not commit the
  consent environment variable: the consent is for one action, not for every future run.

---

## Rules that are not style preferences

These come from RFC-001. A pull request that breaks one of them does not get merged, even when it
works.

1. **Input from outside the process is untrusted** — including from a client we wrote ourselves.
   Validate it against a schema that rejects unknown fields, at the edge.
2. **`condominiumId` always comes from the session**, never from a parameter, body or header. The
   tenant filter goes **inside the query** that fetches the object, not in a check afterwards.
3. **An object outside your tenant returns `404`**, never `403`. A `403` confirms the object
   exists somewhere.
4. **Responses are built by allowlist DTOs.** Never serialise an entity and delete fields — a
   field added next month must not publish itself.
5. **Authorisation is checked next to the data access**, in the domain service, not in route
   middleware. Middleware knows the role; only the query knows whether _this_ user belongs to
   _this_ exchange.
6. **No secret in source, logs, error messages or Git history.** Read configuration through the
   validated env module.
7. **Errors fail closed.** A `catch` that swallows an exception and carries on is a security bug.
8. **Migrations are immutable once committed.** Fix a mistake with a new migration; never edit one
   that someone else has already applied.
9. **New dependency: pin the exact version** and commit the lockfile.

---

## Local setup

See [README.md](README.md). If you get stuck, that is a bug in the README — fix it in your pull
request.

---

## For the repository owner: branch protection

The checks above are advisory until the organisation enforces them. Someone with **admin** on
`jeffpcr-org/Trocas` needs to run this once:

```bash
bash .github/setup/branch-protection.sh
```

It sets `development` as the default branch and protects both long-lived branches: pull request
required, one approval, all CI checks required, no force pushes, no deletions.
