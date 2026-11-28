# @trocas/app

The Trocas client: **one Expo (React Native) codebase** that runs as a native app on Android and
iOS and as a website in the browser. Mobile first — the resident's journey happens on a phone — with
the web build serving the building manager's panel from the same code.

| Target        | How it runs                                     |
| :------------ | :---------------------------------------------- |
| Android / iOS | Expo Go on your phone (QR code), or an emulator |
| Web           | `react-native-web`, exported as a static SPA    |

Why one codebase instead of a separate React + Vite site: see the amendment to RFC-001 (D1, D5, D6)
in [`docs/rfc-001-arquitetura.md`](../../docs/rfc-001-arquitetura.md).

---

## Running it

From the repository root, with the API running (`npm run dev`, see the root README):

```bash
cp apps/app/.env.example apps/app/.env
npm run dev --workspace @trocas/app
```

Then press **`w`** for the browser, **`a`** for an Android emulator, or scan the QR code with
[Expo Go](https://expo.dev/go) on your phone.

### Pointing the app at the API

`EXPO_PUBLIC_API_URL` in `apps/app/.env` depends on where the app runs:

| Where the app runs | Value                                 | Also needed                                 |
| :----------------- | :------------------------------------ | :------------------------------------------ |
| Browser, iOS sim   | `http://localhost:3333`               | —                                           |
| Android emulator   | `http://10.0.2.2:3333`                | —                                           |
| Physical phone     | `http://<your machine's LAN IP>:3333` | API started with `HOST=0.0.0.0`; same Wi-Fi |

Everything prefixed `EXPO_PUBLIC_` is compiled into the bundle and **readable by anyone who has the
app**. Never configure a secret this way; the app holds none. The value is validated at startup by
[`src/config/env.ts`](src/config/env.ts), and release builds refuse plain `http://` to anything but
localhost.

The browser build calls the API cross-origin, so its origin (`http://localhost:8081` by default)
must be in the API's `CORS_ALLOWED_ORIGINS`. The root `.env.example` already includes it. Native apps
are not subject to CORS.

### Scripts

| Command (`--workspace @trocas/app`) | What it does                         |
| :---------------------------------- | :----------------------------------- |
| `npm run dev`                       | Expo dev server (all platforms)      |
| `npm run web` / `android` / `ios`   | Dev server, opening that platform    |
| `npm run build:web`                 | Static web build into `dist/`        |
| `npm run typecheck`                 | `tsc --noEmit`                       |
| `npm test`                          | Jest (`jest-expo`) + Testing Library |

Lint runs from the root (`npm run lint`), like the rest of the monorepo.

---

## Folder structure

```
apps/app/
├── src/
│   ├── app/                 # ROUTES ONLY (Expo Router). Each file re-exports a screen.
│   │   ├── _layout.tsx      #   root layout: providers, status bar, protected navigator
│   │   ├── index.tsx        #   "/"  → the picker, or the board once somebody is selected
│   │   ├── identity.tsx     #   development user picker
│   │   ├── (tabs)/          #   board · exchanges · profile
│   │   ├── listing/         #   new, [id]
│   │   ├── exchange/[id]/   #   index (detail), chat
│   │   ├── resident/[id]    #   a neighbour's public profile
│   │   └── +not-found.tsx   #   unknown URL
│   │
│   ├── features/            # One folder per product feature. Most new code goes here.
│   │   ├── session/         #   who the app acts as (mock identity), the picker
│   │   ├── board/           #   the listings board: search, filters, cards
│   │   ├── listing/         #   one listing, and publishing a new one
│   │   ├── exchanges/       #   my exchanges, the detail with its actions, the chat
│   │   ├── profile/         #   my profile and a neighbour's public profile
│   │   ├── taxonomy/        #   categories and skills
│   │   └── health/
│   │       ├── components/  #   UI that only this feature uses
│   │       ├── hooks/       #   React Query hooks wrapping the endpoints
│   │       └── index.ts
│   │
│   ├── components/          # Shared, feature-agnostic UI
│   │   ├── ui/              #   primitives: Text, Button, Card, Badge, Banner
│   │   └── layout/          #   Screen, Container, Stack, ResponsiveGrid, AppHeader
│   │
│   ├── api/                 # Talking to the API
│   │   ├── client.ts        #   the only place that calls fetch()
│   │   ├── endpoints/       #   one function per route, typed by @trocas/contract
│   │   ├── query-client.ts  #   React Query defaults (retry policy)
│   │   └── query-keys.ts    #   every cache key, in one place
│   │
│   ├── theme/               # Design tokens (colours, spacing, type, breakpoints) + useTheme
│   ├── hooks/               # Shared hooks (useBreakpoint, useResponsiveValue)
│   ├── i18n/                # pt-BR interface text and error-code messages
│   ├── providers/           # App-wide providers (React Query, safe area)
│   └── config/              # Validated environment
│
├── app.json                 # Expo config
└── .env.example
```

### Where does my code go?

| You are writing…                         | Put it in                                   |
| :--------------------------------------- | :------------------------------------------ |
| A new page/URL                           | `src/app/<route>.tsx` re-exporting a screen |
| The screen itself                        | `src/features/<feature>/screens/`           |
| A component only one feature uses        | `src/features/<feature>/components/`        |
| A component two features use             | `src/components/ui` or `components/layout`  |
| A call to a new API route                | `src/api/endpoints/<resource>.ts`           |
| The hook a screen uses to load that data | `src/features/<feature>/hooks/`             |
| Text the person reads                    | `src/i18n/strings.ts`                       |
| A colour, size or spacing value          | `src/theme/tokens.ts` — never inline        |

Tests sit next to the file they test: `Button.tsx` → `Button.test.tsx`. Never put a test (or any
non-route file) under `src/app/` — Expo Router would treat it as a page.

### Adding a feature, end to end

Example: the residents list.

1. **Endpoint** — `src/api/endpoints/residents.ts`, validating against the contract:

   ```ts
   export function listResidents(
     query: { cursor?: string },
     identity: DevIdentity,
     signal?: AbortSignal,
   ) {
     return apiRequest({
       path: '/api/v1/residents',
       query,
       schema: residentsListResponseSchema,
       identity,
       signal,
     });
   }
   ```

2. **Query key** — add `residents: (cursor?: string) => ['residents', cursor] as const` to
   `query-keys.ts`.
3. **Hook** — `src/features/residents/hooks/use-residents.ts` wrapping `useQuery`.
4. **Components and screen** — under `src/features/residents/`, built from `components/ui` and
   `components/layout`.
5. **Route** — `src/app/residents.tsx`: `export { ResidentsScreen as default } from '@/features/residents';`

---

## Conventions

- **Imports** use the `@/` alias for `src/` (`import { Button } from '@/components/ui'`). Import a
  feature through its `index.ts`, not its internal files.
- **Files:** components in `PascalCase.tsx`, everything else in `kebab-case.ts`.
- **Styling:** `createStyles((theme) => ({ … }))` for anything that depends on the theme; tokens
  from `@/theme`, never a raw hex or pixel value. Dark mode then works without extra effort.
- **Responsiveness:** design for a 360 px phone first, then enhance with `useBreakpoint()` /
  `useResponsiveValue()`. Breakpoints: `compact` < 600 ≤ `medium` < 1024 ≤ `expanded`. `Screen` and
  `Container` already handle safe areas, gutters and the maximum content width.
- **Accessibility:** touchable things are at least 44 px (`minTouchTarget`) and have an
  `accessibilityRole` and label. `Text` marks titles as headers for screen readers.
- **Language:** code, identifiers and comments in English; everything the person reads in pt-BR,
  from `src/i18n`.

## Building an Android APK

`expo prebuild` generates `android/` (git-ignored work, not committed) and Gradle builds the release APK.
Two things are specific to this repository:

- **JDK 17.** The Android Gradle plugin does not accept a newer JDK such as 26.
- **A short path on Windows.** Native libraries such as `react-native-gesture-handler` generate file names
  that pass Windows' 260-character limit when the project sits in a deep folder
  (`C:\Users\you\Desktop\Some folder\Trocas`), and the build fails with
  `Filename longer than 260 characters`. Build from a copy near the drive root, such as `C:\t`.

```bash
cd apps/app
npx expo prebuild --platform android --no-install
cd android && ./gradlew assembleRelease   # .\gradlew.bat on Windows
# -> app/build/outputs/apk/release/app-release.apk
```

The release build reads `EXPO_PUBLIC_API_URL` at build time and refuses plain `http://` to anything but
localhost, so the APK is built against `http://localhost:3333` and reaches the API over USB:

```bash
adb reverse tcp:3333 tcp:3333
```

`plugins/with-localhost-cleartext.js` is what lets Android send plain http to `localhost` and
`127.0.0.1` — and only those. Remove it once the API is served over https. The APK is signed with the
debug key, which is fine for a demo and not for a store.

## Rules that are not style preferences

These carry RFC-001 into the client. A pull request that breaks one does not get merged.

1. **The client decides nothing.** Permissions, state transitions and visibility are the API's job.
   Hiding a button is a courtesy, never a control.
2. **Every response is validated** against its `@trocas/contract` schema before a screen sees it.
   `apiRequest` does this; do not call `fetch` anywhere else.
3. **Text is rendered as text.** React escapes children. No `dangerouslySetInnerHTML`, no HTML from
   the API or a user — ESLint refuses it.
4. **No secrets in the app**, and nothing sensitive in `EXPO_PUBLIC_*`. Configuration is read only in
   `src/config/env.ts`.
5. **The development identity is visible and API-driven.** The seed-user selector and the "development
   tool" banner render only when `GET /health` says `authMode: 'mock'`, never because of a client flag.
6. **Error text comes from the error code** (`src/i18n/error-messages.ts`), never from the API's
   `message` or an exception string.

---

## Troubleshooting

- **Edits do not show up in the running app.** Metro's file watcher does not always receive change
  events on mapped or network drives. Restart with a clean cache: `npx expo start --clear`. If it
  keeps happening, clone the repository onto a local disk.
- **"Sem conexão com o servidor" on a phone.** The phone cannot reach `localhost` on your machine:
  use the LAN IP, start the API with `HOST=0.0.0.0`, and check the firewall allows port 3333.
- **"Invalid EXPO_PUBLIC_API_URL" at startup.** `apps/app/.env` is missing or malformed. Copy it from
  `.env.example`, then restart Expo — environment changes need a restart.
- **Two copies of React** (`Invalid hook call`). The root `package.json` pins `react` and `react-dom`
  through `overrides` to the version the Expo SDK needs. Keep those in step when upgrading Expo, then
  reinstall from a clean `node_modules`.
