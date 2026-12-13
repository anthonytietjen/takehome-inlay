# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Inlay is a take-home prototype: a spatial canvas of generated tiles grouped into clusters. A React client and a Hono api in one npm workspace share a typed Zod contract. Data is mocked in memory and image generation is simulated. Deployed to Vercel as one project (https://inlayatietjen.vercel.app/).

Read before changing behaviour:
- `specs/tech-spec.md`: technical decisions, kept current as features land. Update it (and the README's Built / Out of scope lists) when a change alters what it describes.
- `specs/inlay-spec.md`: the design spec (tokens, type scale, states, shortcuts). Section numbers ("spec 09") are referenced in code and docs.

## Commands

Node 26 is required (`.npmrc` has `engine-strict=true`, so `npm install` fails on other versions). Run `nvm use` first.

```bash
npm install            # all workspaces, plus Husky hooks
npm run dev            # api on :3000 and client on :5173 together
npm run lint           # ESLint (one root config)
npm run format         # Prettier
npm run typecheck      # tsc in all packages
npm test               # Vitest, client and api
npm run test:client    # or test:api
npm run test:coverage  # what pre-push runs, with thresholds
npm run test:e2e       # Playwright; starts or reuses both dev servers
npm run build          # tsup bundles the api, Vite builds the client
```

Single tests:

```bash
npm test -w @inlay/client -- src/utils/__tests__/camera.test.ts
npm test -w @inlay/api -- -t "rate limit"
npm run e2e -w @inlay/e2e -- tests/keyboard.spec.ts
E2E_BASE_URL=https://inlayatietjen.vercel.app npm run test:e2e   # against a deployment
```

E2E uses the locally installed Google Chrome (`channel: "chrome"`). For Vercel preview URLs, set `VERCEL_AUTOMATION_BYPASS_SECRET` in `packages/e2e/.env` (git-ignored). Playwright's api dev server runs with `MOCK_LATENCY_MS=0` and `RATE_LIMIT_ENABLED=false`.

Git hooks: pre-commit runs lint-staged (ESLint + Prettier); pre-push runs typecheck and `test:coverage`. Coverage thresholds: 90% on `src/utils/**` (client and api), 60% lines/functions on client `src/components/**`.

## Architecture

Packages (`packages/*`, named `@inlay/<name>`):

- **shared**: Zod schemas (`domain.ts`, `schemas.ts`) and the endpoint contract (`endpoints.ts`: method, Express-style path, params, body, response schema). Consumed as TypeScript source with no build step; tsup inlines it into the api bundle. Client and api never import each other, only `shared`, so a contract change must compile on both sides.
- **api**: Hono. `createApp()` in `app.ts` builds the app without listening; it is used by `server.ts` (local), the tests (`app.request()`), and `api/index.js` at the repo root (the Vercel Function, which imports the tsup bundle `packages/api/dist/app.js`). `createApp()` takes the repository and latency/rate-limit options as dependencies, so tests inject them. Routes register from `endpoints`, converting paths to OpenAPI style; the OpenAPI spec and Scalar docs (`/api/docs`) are generated from the same schemas.
- **client**: React + Vite. TanStack Query for server state (`hooks/useInlay`, `hooks/useGeneration`), local hooks for UI state (camera, selection). `utils/apiClient.ts` fills path params from the shared contract and parses responses with the schemas. Pure logic lives in `utils/` (camera math, spatial keyboard nav, layout, deck grade) and is unit-tested there; components stay thin.
- **e2e**: Playwright against the real client and api, including API-level specs via the `request` fixture.

Things that need multiple files to understand:

- **Generation jobs are stateless.** Vercel functions can't run timers and polls may hit different instances, so the job id encodes tile, start time and planned outcome (`job-<tileId>-<startedAt base36>-<ok|fail>`) and status is computed from elapsed time (`utils/jobStatus.ts`, `utils/jobId.ts`). Don't introduce server-side job state or timers. The client polls `GET /api/jobs/:id` at 500ms intervals.
- **Failure demo** is deterministic: the seeded tile "Fails once; Retry succeeds" (id `chamber-plate-02`) fails its first generation and succeeds on retry (request with `retryOf`). Tests rely on it rather than `MOCK_FAILURE_RATE`.
- **Errors**: one JSON shape `{ error: { code, message, requestId, details? } }` from a central handler. A failed generation is a `failed` job status, not an HTTP error.
- **Data** is in-memory behind `repos/inlayRepository.ts` (reads return copies), seeded from `data/seed.ts`. It resets on restart and on Vercel cold starts. `?inlay=first-run` opens the empty seed inlay.
- **Mock latency** (200 to 800ms by default) applies to data routes only, not health or docs. Rate limits are per-IP, in memory: 100/min overall, 10/min on generate.
- **Canvas**: tiles are absolutely positioned in canvas pixels; `useCamera` + `utils/camera.ts` handle fit, pan, zoom and the three zoom tiers (Interactive, Read-only, Blueprint), where tile controls become `inert`. The camera follows keyboard focus instead of the browser scrolling. Deck tile settings are live per cluster via context and re-grade that cluster's images; they are not saved.
- **Production** builds set `VITE_API_URL` empty (`packages/client/.env.production`) so the client calls `/api` on the same origin; `vercel.json` rewrites `/api/(.*)` to the function.

## Conventions

- UI copy uses the design's vocabulary: tile, cluster, inlay. Never card, node or board in user-facing text.
- Styling uses the design tokens in `client/src/index.css` verbatim. E2E tests enforce type floors (no sans under 14px, no mono under 12px), no borders on tiles or clusters, and pill colours by state.
- Respect reduced motion: animations and transitions turn off.
- Tests live in `__tests__/` next to the code. Drag, pan and layout behaviour belong in Playwright, not jsdom.
- TypeScript is pinned to `~6.0.3` because typescript-eslint doesn't support 7 yet.
- `.local/` is git-ignored private material (exercise brief, notes, design exports). Never reference it from committed files.
