# Inlay

Inlay is a spatial canvas for building a creative project out of generated pieces. Users lay tiles (generated images, written outlines, moodboards and style decks) on a dark canvas and group them into clusters.

This repo is a working prototype: a React client and a TypeScript api that share one typed contract, with mocked data and simulated image generation.

- **Live demo:** https://inlayatietjen.vercel.app/
- **Design spec:** [specs/inlay-spec.md](specs/inlay-spec.md) (converted from the design handoff)
- **Technical spec:** [specs/tech-spec.md](specs/tech-spec.md)

## Assumptions and Scope

The design handoff describes a full product. I built the core loop first (the canvas, the four tile kinds, image generation with its states, and the API boundary), then added the design's interactions one pull request at a time. The [technical spec](specs/tech-spec.md#client) describes each feature in detail.

**Built**

- Design system
- Canvas camera
- Tiles
- Generation
- States
- Creating tiles
- Arranging
- Getting around
- Dock
- Comments
- Keyboard
- Responsive

**Try it**

- Seeded: https://inlayatietjen.vercel.app/
- Empty: https://inlayatietjen.vercel.app/?inlay=first-run
- Not found: https://inlayatietjen.vercel.app/?inlay=no-such-inlay
- Failure and retry: **Make it** on the **Fails once; Retry succeeds** tile
- API docs (using Scalar): https://inlayatietjen.vercel.app/api/docs

**Out of scope for now**

- Dragging tiles into or out of clusters
- Renaming or minimising clusters
- Snap guides
- Upscale, Fork and Edit parameters
- The Frame petal
- Saving deck changes
- Undo inside a tile
- Multiplayer, permissions and sound

**Assumptions**

- Image generation is simulated
- Single user, no sign-in
- Data is in memory and resets on restart
- Desktop first, fitted down to phones

## Project Structure

```
inlay/
├── api/index.js       # Vercel Function entry
├── packages/          # npm workspaces (monorepo)
│   ├── api/           # Node TypeScript backend and unit tests
│   ├── client/        # React TypeScript frontend and unit tests
│   ├── shared/        # Zod contract and shared logic
│   └── e2e/           # Playwright end-to-end tests
├── specs/             # Design and technical specs
└── vercel.json        # Vercel settings
```

## Architecture

```mermaid
flowchart LR
    FE["<b>Frontend</b><br/>React<br/>Vite<br/>TanStack Query<br/>Zod<br/>Vitest"] -- "HTTP + JSON" ---> BE["<b>Backend</b><br/>Hono<br/>Zod<br/>Pino (logging)<br/>OpenAPI + Scalar (docs)<br/>Vitest"]
    BE --> Store[("In-memory data")]
    BE --> Jobs["Simulated generation"]
    FE -. drives .- E2E["<b>End-to-end tests</b><br/>Playwright"]
    FE -.- Shared["<b>Shared</b><br/>Zod contract<br/>Tile and cluster builders<br/>Search logic"]
    Shared -.- BE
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
- **Failure demo:** generating on the seeded tile **Fails once; Retry succeeds** fails the first time with "Generation timed out", showing the Needs You state and Retry button from the design. Retry succeeds. Other generations succeed unless random failures are turned on.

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

A failed generation is a job status, not an HTTP error. The `requestId` matches the Pino logs.

## Rate Limiting

Per client IP, in [`middleware/rateLimit.ts`](packages/api/src/middleware/rateLimit.ts):

- **Limits:** 100 requests a minute, and 10 a minute for image generation
- **Over the limit:** `429` with `Retry-After`, and the client shows a message
- **Per instance:** counters live in memory, so each Vercel instance counts on its own

## Optional Enhancements

Extras added from the brief's "Standing Out" list:

- **End-to-end type safety:** shared Zod schemas, checked at compile time and at runtime
- **Optimistic updates with rollback:** edits show at once and roll back if the api refuses them
- **Local persistence:** edits survive a reload and keep working offline
- **Keyboard-first navigation:** a shortcut for each action (`?` lists them)
- **Micro-interactions:** camera flights, filament pulses and lock overshoot

## Deployment

One Vercel project for the client and api, configured in [`vercel.json`](vercel.json). `/api/*` goes to a Vercel Function ([`api/index.js`](api/index.js)), and pushes to `main` deploy to production.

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
 - **Edits are checked by the api but kept in the browser** (localStorage). Vercel Functions don't share memory, so the api can't store them yet. Alternatives include Postgres (see Next Steps).
 - **Comment pins stay where they're placed**, since the design doesn't show moving one.

## Next Steps
 - **Postgres** in place of the in-memory store, behind the existing repository interface
 - **An outbox for offline edits**, sent in order on reconnect
 - **Redis** for a generation job queue and global rate limits
 - **Real-time multiplayer** (cursors, presence, comments) over WebSockets
 - **Auth and permissions** (can edit, can comment, can view)
 - **Security headers** on the client and api (CSP, HSTS, Hono `secureHeaders()`)
 - **CI** (GitHub Actions) running lint, type check, unit and E2E tests on pull requests
