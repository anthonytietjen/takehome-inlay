# Inlay

Inlay is a spatial canvas for building a creative project out of generated pieces. Users lay tiles (generated images, written outlines, moodboards and style decks) on a dark canvas and group them into clusters.

This repo is a working prototype: a React client and a TypeScript api that share one typed contract, with mocked data and simulated image generation.

- **Live demo:** https://inlayatietjen.vercel.app/
- **Design spec:** [specs/inlay-spec.md](specs/inlay-spec.md) (converted from the design handoff)
- **Technical spec:** [specs/tech-spec.md](specs/tech-spec.md)

## Assumptions and Scope

The design handoff describes a full product. With a 1 to 3 hour budget, this first version focuses on the core loop and the API boundary.

**Built**

- The design system from the handoff: Geist type scale, the ground ramp and veils, pills by state, and the reference canvas layout
- A canvas camera that fits the board to the window, pans (drag, touch, scroll, arrow keys) and zooms (pinch, Ctrl/⌘ + scroll, `+` / `-`), with the coordinate readout and the three zoom tiers: Interactive, Read-only and Blueprint
- Seeded clusters of the four tile kinds (image, thought, mood, deck)
- A live Deck tile: its dial, sliders and grade re-grade the cluster's images as you move them
- Simulated image generation: queued, refining with progress, done, or failed with retry
- Loading (skeleton board), first-run empty, not-found and error states, plus the sync and refining status in the chrome
- The dock (bottom centre): Select (V) is the usual canvas. Pan (H, or hold Space) drags the view even from a tile. Link drags a filament from anywhere on a tile to another. Map (M) shows Altitude, a minimap of the clusters with refining and failed tiles marked and your view as YOU: press or drag on it to move the view, or pick a cluster's label to fly there. Lasso draws a loop to select the tiles inside it (⇧ adds to the selection; S on a tile, ⇧ click and ⌘A select from the keyboard and mouse too). Selected tiles wear the design's Selected state; a drag or ⇧ arrows move them together and ⌫ deletes them as one undo step. The tools dim until there's a tile to select
- Off-screen markers: a cluster out of view gets a marker on the screen edge toward it, with its distance ("730px west · 5 tiles"); clicking it flies there
- Comments: the Comment petal drops a pin and opens a card for the first message; Enter sends, and later messages reply in the thread. The check resolves a thread (with Undo). Pins keep their size at all zoom levels and open from the keyboard. Starting and resolving a thread are on ⌘Z, and threads are kept in the browser. The seeded inlay has the design's thread from Jordan
- Moving: drag a cluster by its label and it moves as one body, or drag a floating tile by its header; ⇧ + arrow on a focused tile moves its cluster (or the tile, if floating) one grid step. A move that would land on another cluster or tile springs back. Moves are on the ⌘Z stack and kept in the browser
- Filaments (links between tiles): hovering a tile shows its docking ports; drag from one to another tile to link them, or press L on a focused tile, aim with the arrow keys and press Enter. Linking a linked pair unlinks it. Filaments drift while idle, pulse once on connect, follow deletes and undo, and are kept in the browser. The seeded inlay links its moodboard to the Chamber plate
- Delete and undo: Delete or Backspace on a focused tile removes it, with an Undo in the toast. ⌘Z undoes the last layout change (laying, extruding, a preset or a delete), and ⇧⌘Z or Ctrl+Y redoes it. Deleting a seeded tile hides it in the browser; Reset scene brings it back
- ⌘K search: ⌘K, Ctrl+K, `/` or the header pill opens the omnibar. It searches titles, beats, prompts, style chips and cluster names, groups the results as Inlays and Clusters with the match highlighted, and rings a hovered result's tile in place. Choosing one flies the camera there (420ms ease-out) and focuses the tile; a cluster is framed whole
- Extruding a tile from an edge bead: hovering a tile shows beads on the edges with room. Click a bead for the demo-sized ghost, or press and drag to pull one out: it shows its live size, snaps to 1:1, 4:5, 3:2, 16:9, 2:1 or 9:16 within 12px, and stops one seam short of a neighbour. Then Image, Thought or Mood makes it a tile that joins the cluster at the seam. ⌥ + arrow does the same from the keyboard
- Starter presets on the empty inlay: Story outline & script, Moodboard & aesthetic deck and Freeform concept board each lay a named starter cluster, frame it, and start generating its first plate. Back to the empty void clears it
- Laying tiles from the radial menu: right-click bare canvas (⇧↵ from the keyboard, long-press on a phone) and pick Image, Thought, Mood or Deck. The tile lands where you clicked with a New pill, shows at once and rolls back with the error if the api refuses it. Laid tiles survive a reload; Reset scene clears them
- Keyboard support: Tab through tiles in reading order, arrow keys between tiles or to pan, Enter and Esc in and out of a tile, and `?` for the shortcuts list
- Responsive from phones to wide monitors, with reduced motion respected

**Try the states**

- First-run empty state, with the three starter presets: https://inlayatietjen.vercel.app/?inlay=first-run
- Not found: https://inlayatietjen.vercel.app/?inlay=no-such-inlay
- Generation failure and retry: press **Make it** on **Chamber: plate 02** on the main board

**Out of scope for now**

- Dragging a tile into or out of a cluster (the bento snap), and minimising clusters
- Snap guides while extruding, and filaments that carry a reference (a link changes nothing yet)
- Saving deck changes (they're live but local to the session)
- The dock's sound toggle
- Multiplayer and permissions (comments are single-user: you write as "You"), and the Frame petal
- The local undo stack inside a tile (prompt edits, slider moves), and sound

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

Extras from the brief's "Standing Out" list (update as built):

- **End-to-end type safety:** the client and api share Zod schemas and types from `shared`, checked at compile time and at runtime.
- **Optimistic updates with rollback:** a laid tile shows immediately and rolls back, with the api's error, if the call fails.
- **Keyboard-first navigation:** Tab and arrow keys between tiles, ⌘K search with camera flights, ⇧↵ for the radial menu, ⌥ + arrow to extrude, and Esc to back out of menus.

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
 - **Laid tiles, deletions, moves, filaments and comments are kept in the browser** (localStorage), and the api only validates and stamps laid tiles. The mock api has no database, and Vercel Functions don't share memory, so a tile stored on one instance could vanish on the next request. Like job ids, a laid tile's id names its kind, so any instance can generate it. Postgres (see Next Steps) would replace this.

## Next Steps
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
