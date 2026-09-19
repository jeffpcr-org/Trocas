<!--
  Target `development`, never `main` directly.
  Branch name: <type>/<issue>-<slug>, e.g. feat/3-public-profile
-->

Closes #

## What changes

<!-- One paragraph. What a reviewer needs to know to read the diff. -->

## How to verify

<!--
  Commands and expected result, so the reviewer reproduces it instead of
  guessing. Example:

    npm run db:up && npm run db:reset && npm run dev
    curl -s localhost:3333/health | jq
    curl -s -H 'X-Trocas-Dev-User: usr_clara' \
            -H 'X-Trocas-Dev-Condominium: condo_torres_60' \
            localhost:3333/api/v1/me | jq
-->

## Screens

<!-- Screenshot or recording when a screen changed. Delete if not applicable. -->

---

## Definition of Done

- [ ] The "done when" criteria of the issue are met and were demonstrated
- [ ] Build, lint, type-check and tests are green in CI
- [ ] Documentation updated where it applies (`docs/`, `README.md`, API contract)
- [ ] Works on both the app and the web when the issue touches both

## Review checklist for every new route

<!-- Delete this whole section if the change adds no HTTP route. -->

- [ ] Input validated against a schema that **rejects unknown fields**
- [ ] `condominiumId` comes from the session, never from the client
- [ ] The tenant filter is **inside the query**, not a check performed afterwards
- [ ] Role checked when the action requires a role
- [ ] Relationship to the object checked when the action requires participation
- [ ] Response built by an allowlist DTO, never by serialising the entity
- [ ] An object outside the tenant returns `404`, not `403`
- [ ] Errors return a stable code, never a stack trace or internal detail
- [ ] Nothing sensitive in the logs — the event, not the content it carries
- [ ] The cross-tenant suite covers the route
- [ ] No secret added to the repository
- [ ] New dependency: version pinned and lockfile updated
