# Inlay

Inlay is a spatial canvas for building a creative project out of generated pieces. Users lay tiles (generated images, written outlines, moodboards and style decks) on a dark canvas and group them into clusters.

This repo is a working prototype: a React client and a TypeScript api that share one typed contract, with mocked data and simulated image generation.

- **Live demo:** https://inlayatietjen.vercel.app/
- **Design spec:** [specs/inlay-spec.md](specs/inlay-spec.md) (converted from the design handoff)
- **Technical spec:** [specs/tech-spec.md](specs/tech-spec.md)

## Assumptions and Scope

The design handoff describes a full product. I built the core loop first (the canvas, the four tile kinds, image generation with its states, and the API boundary), then added the design's interactions one pull request at a time. The [technical spec](specs/tech-spec.md#client) describes each feature in detail.

**Built**

- **Design system:** the handoff's tokens, Geist type scale, ground ramp, pills by state and reference canvas layout
- **Canvas camera:** fit, pan, zoom and the three zoom tiers (Interactive, Read-only, Blueprint)
- **Tiles:** image, thought, mood and deck. Moving a Deck's controls re-grades its cluster's images live
- **Generation:** queued, refining with progress, done, or failed with Retry (simulated)
- **States:** skeleton loading, a first-run empty inlay with three starter presets, not found and error dialogs, and the sync capsule (Synced to cloud, Saving edits…, or Offline · Saved in amber)
- **Creating tiles:** the radial menu (right-click), and extruding from an edge bead by click or drag, with ratio snapping. Extruding from a floating tile makes a new cluster of the two
- **Arranging:** move clusters and floating tiles, link tiles with filaments, delete, and undo or redo (⌘Z, ⇧⌘Z)
- **Getting around:** ⌘K search that flies the camera to a result (searched on the api with `?q=&limit=`, plus tiles laid in the browser), the Altitude minimap (M) and edge markers for clusters out of view
- **Dock:** Select, Pan, Lasso (select several tiles to move or delete together) and Link
- **Comments:** pins and threads from the radial menu's Comment petal
- **Keyboard:** Tab and arrow keys between tiles, and a shortcut for each action (`?` lists them)
- Responsive from phones to wide monitors, with reduced motion respected

**Try the states**

- First-run empty state, with the three starter presets: https://inlayatietjen.vercel.app/?inlay=first-run
- Not found: https://inlayatietjen.vercel.app/?inlay=no-such-inlay
- Generation failure and retry: press **Make it** on **Chamber: plate 02** in the seeded inlay

**Out of scope for now**

- Dragging a tile into or out of a cluster (the bento snap), and renaming or minimising clusters
- Snap guides while extruding, and filaments that carry a reference (a link changes nothing yet)
- Upscale, Fork and Edit parameters on image tiles, and the Frame petal
- Saving deck changes (they're live but local to the session)
- The local undo stack inside a tile (prompt edits, slider moves)
- Multiplayer and permissions (comments are single-user: you write as "You"), and sound

**Assumptions**

- Image generation is simulated with stock images from the design handoff. No real AI model is called.
- Single user, no sign-in. The api starts with the seeded "Descent: concept board" and an empty "Untitled inlay" (`first-run`) for the first-run state.
- Data is held in memory, so it resets when the api restarts (and on Vercel cold starts).
- Desktop first, designed at 1440×900 like the handoff, and fitted to smaller windows and phones. A recent version of Chrome, Firefox or Safari.
- UI copy follows the design's vocabulary: tile, cluster and inlay (never card, node or board).

## Project Structure

```
inlay/
├── api/
│   └── index.js           # Vercel Function: runs the api for /api/*
├── packages/              # npm workspaces, as defined in package.json
│   ├── api/               # TypeScript API: Hono framework, Scalar docs,
│   │   │                  #   Pino logging, in-memory mock data
│   │   └── src/
│   │       ├── app.ts     # Hono routes and middleware, shared by the
│   │       │              #   local server, tests and Vercel
│   │       ├── server.ts  # local Node entry point
│   │       ├── routes/    # one file per resource
│   │       ├── repos/     # data access (in-memory for now)
│   │       ├── data/      # seed data: the design's Descent scene
│   │       └── utils/     # pure, unit-tested helpers
│   │                      #   (tests in __tests__/)
│   ├── client/            # React frontend: Vite, TanStack Query,
│   │   │                  #   UI components
│   │   └── src/
│   │       ├── components/ # inlay view, canvas, tiles, states
│   │       ├── hooks/     # data hooks, camera, deck grade
│   │       └── utils/     # pure, unit-tested helpers
│   │                      #   (tests in __tests__/)
│   ├── e2e/               # Playwright tests against the running
│   │                      #   client and api
│   └── shared/            # Zod schemas, types and endpoint contract
│                          #   shared by client and api
├── specs/
│   ├── inlay-spec.md      # design spec, converted from the design handoff
│   ├── tech-spec.md       # technical decisions
│   └── design-assets/     # images from the design handoff
└── vercel.json            # Vercel build, output and rewrite settings
```

## Architecture

```mermaid
flowchart LR
    subgraph client [client: React + Vite]
        UI[Canvas UI] --> TQ[TanStack Query]
    end
    subgraph api [api: Hono]
        Routes[Routes + Zod validation] --> Store[(In-memory store)]
        Routes --> Jobs[Generation job simulator]
    end
    shared[shared: Zod schemas + types]
    TQ -- REST / JSON --> Routes
    client -. imports .-> shared
    api -. imports .-> shared
    api --> Docs[Scalar docs]
```

The client and api never import from each other. The only code they share is the contract in `shared`, so a schema change fails the TypeScript build on both sides.

## Running on Localhost

### Node Version

The project is pinned to Node 26 so all developers run the same version.

- [`.nvmrc`](.nvmrc) sets the version for nvm. Run `nvm use` in the project root to switch.
- `engines` in the root [`package.json`](package.json) requires Node 26, and [`.npmrc`](.npmrc) sets `engine-strict=true`, so `npm install` fails on any other version instead of only warning.
- Vercel also reads `engines` to choose the Node version for builds and functions.

``` bash
nvm use
```

### Install and Run

The project is set up as an npm workspace with three packages: `client`, `api` and `shared`. Running `npm install` from the root installs packages for each workspace and shares common versions between them, avoiding duplicate downloads. It also links `shared` into the client and api, so both import the same Zod schemas.

``` bash
# from project root folder
npm install     # installs all workspaces and sets up the git hooks
npm run dev     # starts the api and client together
```

- Client: http://localhost:5173
- API: http://localhost:3000

## Unit Tests

``` bash
# Run all unit and component tests (client and api)
npm test
```

### Client Unit & Component Tests

Vitest, React Testing Library and MSW (Mock Service Worker).

Coverage thresholds: 90% for `utils/` (pure logic, cheap to test fully), 60% for components (layout and drag interactions are covered by the Playwright E2E tests instead).

``` bash
npm run test:client
```

### API Unit Tests

Vitest with Hono's `app.request()`.

Coverage threshold: 90% for `utils/` (pure logic, cheap to test fully).

``` bash
npm run test:api
```

## E2E Tests

Playwright launches a real browser against the running client and api, so these tests cover the full flow between them, including canvas interactions like drag and pan.

The tests use the Google Chrome installed on your machine (macOS, Windows or Linux x64), so there is no separate browser download. Chrome must be installed.

``` bash
# Optional: install Google Chrome through Playwright if it's missing
npx playwright install chrome

# Run Playwright end-to-end tests
npm run test:e2e

# Run them against a deployed site instead (no local servers needed)
E2E_BASE_URL=https://inlayatietjen.vercel.app npm run test:e2e
```

Vercel preview URLs are protected by Vercel Authentication. To test one, copy [`packages/e2e/.env.example`](packages/e2e/.env.example) to `packages/e2e/.env` (git-ignored) and set `VERCEL_AUTOMATION_BYPASS_SECRET` to the project's Protection Bypass for Automation secret.

## Git Hooks

Set up with Husky when you run `npm install`.

- **[pre-commit](.husky/pre-commit):** lint-staged runs ESLint and Prettier on staged files only, so commits stay fast.
- **[pre-push](.husky/pre-push):** type check, then unit tests with coverage. Fails if coverage drops below the thresholds listed under Unit Tests, as defined in the [client](packages/client/vitest.config.ts) and [api](packages/api/vitest.config.ts) Vitest configs.

``` bash
# Run the same checks by hand
npm run lint            # ESLint
npm run format          # Prettier
npm run typecheck       # TypeScript, all packages

# Run unit tests with a coverage report (HTML report in coverage/)
npm run test:coverage
```

## API Documentation

The OpenAPI spec is generated from the shared Zod schemas, so the docs always match the code.

| | Live | Local |
|---|---|---|
| Interactive docs (Scalar) | https://inlayatietjen.vercel.app/api/docs | http://localhost:3000/api/docs |
| OpenAPI spec (JSON) | https://inlayatietjen.vercel.app/api/openapi.json | http://localhost:3000/api/openapi.json |

## Mock Backend Behavior

The api serves realistic mock data from memory and simulates a slow backend, so the client's loading and error states can be seen:

- **Latency:** data requests wait 200 to 800ms. The health check and docs respond right away.
- **Generation:** an image job goes from queued to refining (progress climbs over about 4 seconds) to done. Jobs are worked out from their start time, so they need no background timers and any Vercel instance can answer a poll.
- **Failure demo:** generating on the seeded tile **Chamber: plate 02 (fails once, retry works)** fails the first time with "Generation timed out", showing the Needs You state and Retry button from the design. Retry succeeds. Other generations succeed unless random failures are turned on.

### Environment Variables

| Variable | Package | Default | Purpose |
|---|---|---|---|
| `PORT` | api | `3000` | Port the api listens on |
| `MOCK_LATENCY_MS` | api | `200-800` | Simulated delay on data requests: a range (`200-800`), a fixed delay (`300`) or `0` for none |
| `MOCK_GENERATION_MS` | api | `4000` | How long a generation job takes, start to finish |
| `MOCK_FAILURE_RATE` | api | `0` | Share of generation jobs that fail at random, e.g. `0.15`. Off by default; the seeded failure demo works either way |
| `RATE_LIMIT_ENABLED` | api | `true` | Turns rate limiting off for tests |
| `CORS_ORIGINS` | api | `http://localhost:5173` | Comma-separated origins allowed to call the api |
| `LOG_LEVEL` | api | `info` | Pino log level (`silent` in unit tests) |
| `VITE_API_URL` | client | `http://localhost:3000` | Where the client sends api requests. Production builds set it empty in [`.env.production`](packages/client/.env.production), so they call the same origin |

Unit and E2E tests set latency to `0` and turn rate limiting off, and use the seeded tile to test failure and retry, so results are predictable.

## Error Handling

All api errors use one JSON shape, handled by a central error handler:

``` json
{ "error": { "code": "VALIDATION_ERROR", "message": "kind must be image, thought, mood or deck", "requestId": "a1b2c3" } }
```

- **400** invalid input, with Zod's field errors in `details`
- **404** unknown inlay, cluster, tile or job
- **429** rate limit reached, with `Retry-After`
- **500** unexpected errors (logged with the request ID, message kept generic)

A failed generation is not an HTTP error: the job reports `status: "failed"` with a reason, and the tile shows Needs You. The `requestId` also appears in the Pino logs, so a reported error can be traced to its log lines.

## Rate Limiting

The api limits requests per client IP with a small fixed-window limiter in [`middleware/rateLimit.ts`](packages/api/src/middleware/rateLimit.ts) (`hono-rate-limiter` doesn't support Hono 5 yet). Behind Vercel's proxy, the client IP is read from the `x-forwarded-for` header, so users don't share one limit.

- **General:** 100 requests per minute.
- **Image generation** (`POST /api/tiles/:id/generate`): 10 per minute, since generation is an expensive call.

Over the limit, the api returns `429 Too Many Requests` with a `Retry-After` header, and the client shows a message instead of failing silently. Allowed responses include a `RateLimit-Remaining` header.

For this first version, the counters are kept in memory, so on Vercel each function instance counts separately. A shared store (e.g. Redis) or Vercel's firewall rate limiting would make the limit global.

## Optional Enhancements

Extras from the brief's "Standing Out" list:

- **End-to-end type safety:** the client and api share Zod schemas and types from `shared`, checked at compile time and at runtime.
- **Optimistic updates with rollback:** edits (laying, moving, deleting, linking, commenting) show at once and go to the api; one the api refuses rolls back with its reason. Undo sends the opposite request.
- **Local persistence:** laid tiles, moves, links, deletes and comments are kept in the browser per inlay, so they survive a reload. Offline, edits keep working and the header reads Offline · Saved.
- **Keyboard-first navigation:** Tab and arrow keys between tiles, ⌘K search, ⇧↵ for the radial menu, ⌥ + arrow to extrude, ⇧ + arrow to move, and Esc to back out.
- **Micro-interactions:** 420ms camera flights, a pulse along a filament when it connects, a 4% overshoot when an extruded tile locks, and a white rim flash when an image finishes.

## Deployment

The client and api deploy together as **one Vercel project**, so they share a domain and production needs no CORS. All settings live in [`vercel.json`](vercel.json), not the Vercel dashboard:

- **Build:** `npm run build` builds all packages. The client's static files come from `packages/client/dist`.
- **API:** [`api/index.js`](api/index.js) is a Vercel Function that runs the bundled Hono app. A rewrite sends all `/api/*` requests to it, including `/api/docs`.
- **Client:** production builds call the api on the same origin (`/api/...`).

To deploy, import the GitHub repo in Vercel and keep the default settings; `vercel.json` overrides them. Pushes to `main` deploy to production, and other branches get preview URLs.

## Decisions Made
 - **REST API**. Alternatives include GraphQL, tRPC and gRPC.
 - **React with Vite**. Alternatives include Next.js and Astro.
 - **Hono** as the api framework. Alternatives include Express and Fastify.
 - **Zod schemas** as the single API contract for client and api. Alternatives include tRPC and ts-rest.
 - **TanStack Query** for server state. Alternatives include Vercel SWR and RTK Query.
 - **Scalar** for API docs. Alternatives include Swagger UI and Redoc.
 - **Pino** for structured logging. Alternatives include Winston and Hono's built-in logger.
 - **npm workspaces** for the monorepo. Alternatives include pnpm and Yarn workspaces.
 - **ESLint and Prettier** for linting and formatting. Alternatives include Biome.
 - **Vercel** for deployment (static client, api as Vercel Functions). Alternatives include Render and Fly.io.
 - **Edits go to the api as REST resources, and the browser keeps the result** (localStorage). `PATCH` and `DELETE /api/tiles/:id` move and delete tiles, `/api/inlays/:id/links` and `/api/links/:id` draw and cut filaments, and `/api/inlays/:id/comments` and `/api/comments/:id` start, reply to, resolve and take back threads. The api checks each edit with Zod and stamps it, but stores nothing: the mock has no database, and Vercel Functions don't share memory, so an edit stored on one instance could vanish on the next request. Like job ids, the ids the client makes (`new-<kind>-…`, `link-…`, `comment-…`) carry enough for any instance to check them. A refused edit (400 or 404) rolls back; offline, rate limited or a server error, it stays in the browser. Postgres (see Next Steps) would store them.
 - **Comment pins stay where they're placed.** The design doesn't show moving a comment or tying it to a tile, so a pin can't be dragged and doesn't follow a tile that moves.

## Next Steps
 - **An outbox for offline edits:** edits made offline are kept in the browser but not sent later. Queue them and send them on reconnect, in order.
 - **Postgres** in place of the in-memory store, behind the existing repository interface in `packages/api`. The data is relational (inlays → clusters → tiles), and JSONB columns can hold each tile kind's content.
 - **Job queue** (e.g. BullMQ on Redis) for image generation, so jobs survive restarts
 - **Real-time multiplayer** (cursors, presence, comments) over WebSockets, as described in the design spec
 - **Auth and permissions** (can edit, can comment, can view)
 - **API security headers** with Hono `secureHeaders()`
 - **Global rate limiting:** move the counters from memory to a shared store (e.g. Redis) or Vercel's firewall rate limiting, so limits hold across Vercel instances
 - **Content Security Policy and security headers** on the client (set in `vercel.json`): CSP limits where scripts, styles and images can load from, plus HSTS, `X-Content-Type-Options`, `Referrer-Policy` and frame protection
 - **Set `CORS_ORIGINS`** if the client and api ever deploy to separate domains (the api already reads it; today they share one domain)
 - **CI/CD pipeline** (e.g. GitHub Actions) running E2E tests on pull requests, along with lint, type check and unit tests, since local git hooks can be skipped
 - **Zustand** for client UI state (camera, selection) if it grows beyond local React hooks. Alternatives include Context API and Jotai.
 - **Storybook** for browsing tile states in isolation as the component library grows
 - **GraphQL** if clients start needing flexible, nested queries across inlays, clusters and tiles
