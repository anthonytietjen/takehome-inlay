# Inlay: technical spec

Technical decisions for the build. The visual and interaction design lives in [inlay-spec.md](inlay-spec.md).

## Workspace

- npm workspaces, all packages under `packages/`:
  - `packages/client`: React + Vite frontend
  - `packages/api`: TypeScript API
  - `packages/shared`: Zod schemas and types (`@inlay/shared`), imported by client and api
- Root `package.json` is `private: true` with `"workspaces": ["packages/*"]`.
- `npm run dev` at the root starts api and client together (`concurrently`).
- Root check scripts: `lint` (ESLint), `format` (Prettier), `typecheck` (`tsc` across packages).
- Packages are named `@inlay/client`, `@inlay/api`, `@inlay/shared` and `@inlay/e2e` (Playwright, which tests client and api together).
- `shared` is consumed as TypeScript source (no build step); Vite and tsx compile it, and tsup inlines it into the api build.
- **TypeScript 6.0**, pinned with `~6.0.3`: TypeScript 7 is out, but typescript-eslint supports only up to 6.0.
- npm 11 blocks dependency install scripts until approved; `allowScripts` in the root `package.json` approves `esbuild` and `fsevents`.
- Root test scripts: `test` (all), `test:client` (`npm test -w @inlay/client`), `test:api` (`npm test -w @inlay/api`), `test:coverage`, `test:e2e` (Playwright).
- Node 26, pinned so all developers match: `.nvmrc` contains `26`, root `package.json` has `"engines": { "node": ">=26 <27" }`, and `.npmrc` sets `engine-strict=true` so `npm install` fails on other versions.
- Ports: client on 5173 (Vite default), api on 3000 (Hono default). The client calls the api directly (URL from `VITE_API_URL`).

## Domain model

| Entity | Notes |
|---|---|
| Inlay | The workspace. Has clusters. |
| Cluster | Named group of edge-locked tiles. Has tiles. |
| Tile | Kind: `image`, `thought`, `mood`, `deck`. Has status, position, size, content. `kind` decides the shape of `content` (a Zod discriminated union). `clusterId` is null for a floating tile. |
| GenerationJob | One image generation: `queued` → `refining` (progress %) → `done` or `failed`. |

Ids are lowercase slugs (e.g. `descent`, `chamber-plate-02`), validated by the shared `IdSchema`.

## Shared contract

- Zod schemas in `shared` are the single source of truth.
- Types come from `z.infer`, so client and api fail to compile if the contract drifts.
- The api validates requests with the schemas. The client parses responses with them.
- `endpoints.ts` lists each endpoint's method, path (Express style, `/api/inlays/:id`), path params, query params, body and response schema. The api converts paths to OpenAPI style (`{id}`) when registering routes.

Endpoints so far:

| Method | Path | Returns |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/inlays/:id` | The inlay with all of its clusters and tiles (`InlayDetail`) |
| GET | `/api/inlays/:id/search?q=&limit=` | Tiles and clusters matching `q` (1 to 100 characters, trimmed): `{ query, limit, total, tiles, clusters }`. `limit` (1 to 50, default 20) caps the tile hits; `total` counts them all. A tile hit names the tile and says where the match was, with the matched text marked. Searches the stored inlay only |
| POST | `/api/inlays/:id/tiles` | Lays a tile (`201`). Body `{ kind, x, y }`: the kind's default title and size, floating, centred on the canvas point. Not stored: the client keeps laid tiles in localStorage, and the id (`new-<kind>-…`) names the kind so generation works on any instance |
| POST | `/api/inlays/:id/starters` | Lays a first-run preset (`201`). Body `{ starter, x, y }`: a named cluster and its tiles. Not stored, like laid tiles |
| POST | `/api/inlays/:id/clusters` | Makes a cluster (`201`). Body `{ name, tileIds }`; the tiles must be known (404). Returns `{ id, name }` with a stamped `new-cluster-…` id |
| PATCH | `/api/tiles/:id` | Moves a tile. Body `{ x, y }` (finite, within ±1,000,000); returns `{ id, x, y, updatedAt }`. A cluster move sends one per tile |
| DELETE | `/api/tiles/:id` | Deletes a tile (`204`) |
| POST | `/api/tiles/:id/restore` | Brings a deleted tile back, for undo (`204`) |
| POST | `/api/inlays/:id/links` | Draws a filament (`201`). Body is the link with the id the client made, so a retry is safe; `from` and `to` must differ (400) and both be known tiles (404) |
| DELETE | `/api/links/:id` | Cuts a filament (`204`) |
| POST | `/api/inlays/:id/comments` | Starts a thread with its first message (`201`) |
| POST | `/api/comments/:id/messages` | Replies to a thread (`201`) |
| PATCH | `/api/comments/:id` | Resolves or reopens a thread. Body `{ resolved }`; returns `{ id, resolved, updatedAt }` |
| DELETE | `/api/comments/:id` | Takes back a thread, for undo (`204`) |
| POST | `/api/tiles/:id/generate` | Starts a generation job for an image tile (`202`, job queued). Optional body `{ retryOf }` names the failed job being retried |
| GET | `/api/jobs/:id` | The job's status and progress |

Edits are checked and stamped, not stored (`routes/edits.ts`): ids are checked against the stored inlay, or by the pattern the client makes them with (`new-<kind>-…` tiles, `link-<time>-<from>-<to>` filaments, `comment-<time>` threads), so any Vercel instance can answer. Unknown ids get `404 NOT_FOUND`.

## API

- **Hono** server, REST/JSON.
- **OpenAPI** spec generated from the Zod schemas, served at `/api/openapi.json`; **Scalar** serves the docs at `/api/docs`.
- **Pino** structured JSON logging, with Hono `requestId()` on each request.
- Central error handler with one error shape: `{ error: { code, message, requestId, details? } }`. Status codes: 400 (Zod validation, field errors in `details`), 404, 429, 500 (generic message, full error logged). A failed generation job is a `failed` job status, not an HTTP error.
- Rate limiting per client IP (read from `x-forwarded-for` behind Vercel's proxy) with a small fixed-window limiter (`middleware/rateLimit.ts`; `hono-rate-limiter` only supports Hono 4): 100 requests/min overall on `/api/*`, 10/min for `POST /api/tiles/:id/generate` once that endpoint exists. Over the limit: `429` with `Retry-After` and error code `RATE_LIMITED`; allowed responses carry `RateLimit-Remaining`. The client shows a message on 429. In-memory counters, so limits are per Vercel instance for now. Limits are configurable and turned off in unit and E2E tests, like the mock latency.
- CORS via Hono's `cors()` middleware. Allowed origins come from `CORS_ORIGINS` (comma-separated), defaulting to the local client (`http://localhost:5173`).
- `createApp()` in `app.ts` builds the app without starting a server. `server.ts` runs it on Node locally; a Vercel entry will reuse it, so either Vercel layout stays possible.
- In-memory data behind a repository interface (`repos/`), so a real database can replace it later. `createApp()` takes the repository as a dependency, so tests can pass in their own data. Reads return copies, so callers can't change stored data.
- Seed data (`data/seed.ts`) is the design's "Descent: concept board" scene: one cluster with all four tile kinds, plus the floating failure demo tile. Images are the design handoff's mock "generated" images, copied to `packages/client/public/images/` and served with the client. The Chamber tile starts empty.
- Mock latency (`middleware/mockLatency.ts`) applies to data routes only, so the health check and docs stay fast. `MOCK_LATENCY_MS` takes a range (`200-800`, the default), a fixed delay or `0`. `createApp()` options override latency and the rate limit, so tests can turn them on with small values.
- **Generation jobs are stateless.** Vercel functions can't run timers after they respond, and polls may reach different instances. So a job's id encodes its tile, start time and planned outcome (`job-<tileId>-<startedAt base 36>-<ok|fail>`), and its status is worked out from the time since it started: queued for the first 20% of `MOCK_GENERATION_MS`, then refining with progress to 100, then done. A failing job stops at 60% with "Generation timed out". The outcome is decided when the job starts (seeded failure tile or `MOCK_FAILURE_RATE`).
- Only image tiles can be generated (`400 NOT_AN_IMAGE_TILE` otherwise). A retry passes the failed job's id as `retryOf`; it must be a failed job for the same tile (`400 INVALID_RETRY`).
- A done job returns `imageUrl`, the tile's mock result (`generatedImages` in the seed, e.g. the Chamber tile gets `chamber-figure.png`).
- Not built yet: saving the result to the tile (it shows until reload) and blocking a second job while one is running. Both need shared state, so they come with a real store.
- Mock behavior (latency, random failure rate) is configurable. Random failures are off by default.
- Seeded failure demo: the tile "Chamber: plate 02 (fails once, retry works)" (named after the design's Generation Lifecycle example, with the hint added so reviewers know the failure is intentional) fails its first generation with "Generation timed out" and succeeds on retry (a request with `retryOf`), with no stored state, so it works the same on any Vercel instance. Tests use it for the failure path instead of randomness.

## Client

- React + Vite (no meta-framework).
- **Server state:** TanStack Query.
- **UI state** (camera, selection, open menus): local React hooks. Zustand is the next step if it grows.
- The page loads the seeded `descent` inlay with `useInlay()` (TanStack Query, no automatic retries so errors show at once with a Retry button) and shows its loading, error, empty or loaded state.
- `Canvas` draws clusters and tiles at their saved positions (absolute positioning in canvas pixels). A cluster's frame is the bounding box of its tiles plus padding (`utils/layout.ts`). `useCamera` pans and zooms the whole layer (see Camera below).
- **Design system:** `index.css` uses the spec's tokens verbatim (ground ramp, veils, ink, accent, signal, divider, radii, ease) and its type scale. Geist and Geist Mono are self-hosted with `@fontsource-variable` (no third-party font requests). E2E tests check the fonts load, the ground ramp and radii, no borders on tiles or clusters, the type floor (no sans under 14px, no mono under 12px) and pill colors by state.
- **Chrome and canvas** follow the reference canvas (spec 03): a floating panel with the wordmark, inlay name and the sync capsule, a `N TILES REFINING` capsule while jobs run, and the dot-grid ground. Clusters are an `--s1` bed (padding 24, gap 8) with a name chip above. The seed uses the reference grid (columns 268/316/316, rows 188/202/156).
- **Sync capsule** (spec 09, system health): `useSync` is a small store outside React (`useSyncExternalStore`) that counts api writes in flight (`trackWrite` wraps laying a tile or preset, starting a generation, and saving edits) and listens for the browser's `online` and `offline` events. The capsule (`role=status`) reads `Saving edits…` with a breathing ring while a write is in flight, `Offline · Saved` in amber when the browser is offline (amber's third use in the design; edits are still kept in the browser), and `Synced to cloud` otherwise. On phones the capsule hides while synced and shows otherwise.
- **Saving edits** (`useLaidTiles`): a change applies at once, then `requestsFor` maps it to its api requests, sent together: a move PATCHes each moved tile, a delete DELETEs, a link POSTs, a thread POSTs, a resolve PATCHes, and a batch sends each step. Undo and redo send the opposite or the same requests (an undone delete restores the tile; an undone lay deletes it). Tiles still pending confirmation are left out. If the api refuses (a 4xx other than 429), the change is rolled back, taken off the undo stacks, and a `role=alert` toast says why ("Couldn't save the move. …"). Offline (no request is sent), rate limited or a server error, the change stays in the browser. A reply POSTs its message and is taken back out if refused.
- **States** (`InlayView`): while loading, the chrome and a skeleton of the board in frosted tiles (spec 09 Queued beam, once per 1.7s); an inlay with no tiles shows the first-run state over the live canvas (spec 07, `FirstRun`: seed ring, Display type "Lay your first inlay", and the three presets; the panel lets right-clicks through to the canvas); a 404 shows Inlay not found with a link back; other errors show the cause, request id and Retry in a dialog with the signal rim. `?inlay=<id>` opens another inlay (the seed has `first-run`, an empty one). With reduced motion, animations and transitions turn off.
- **Camera** (`useCamera`, pure math in `utils/camera.ts`): the scene fits the window on load, leaving room for the chrome and readout, never above 100%, and refits on resize until you move. Drag the ground to pan (mouse presses on tiles and controls don't pan; touch pans anywhere but controls, with a small threshold so taps still click), scroll to pan, pinch or Ctrl/⌘ + scroll to zoom at the cursor, arrow keys pan and `+` / `-` zoom when the canvas has focus, `⇧1` fits, `⌘0` goes to 100%. The dot grid moves and scales with the camera.
- **Keyboard** (spec 11 shortcuts, plus what keyboard users expect of a canvas): Tab goes to the header's Search pill, the canvas, then each tile in reading order (top to bottom, then left to right), then its controls, then the readout. Arrow keys on a focused tile move to the neighbouring tile in that direction (`utils/spatialNav.ts`: only tiles wholly past the edge count; aligned and nearest win); on the canvas they pan, and they work right after load. Enter goes into a tile's controls, Esc backs out to the tile, then the canvas. Sliders and the grade keep their own arrow keys. The camera follows keyboard focus: the browser's own scroll-into-view is undone and the camera pans instead, keeping the focused tile clear of the chrome. In Read-only and Blueprint, tile controls are `inert`, so Tab skips them too. `?` (or the Keys button) opens the shortcuts list in a native modal dialog.
- **Laying tiles** (spec 03 radial menu): right-click bare canvas, ⇧↵ on the focused canvas, or a 500ms long-press on touch opens six petals around the point (Comment drops a comment pin; Frame is disabled: not in this build). Arrow keys move between petals, Enter picks, Esc, Tab or a click outside closes. A pick shows the tile at once with a `pending-` id, then swaps in the api's tile, or removes it and shows a `role=alert` toast with the api's message (`hooks/useLaidTiles.ts`). Laid tiles wear a New pill, are saved to localStorage per inlay and survive a reload; Reset scene in the readout clears them. Laying never refits the camera: it fits on load, on resize until the user moves, and on Reset view.
- **Starter presets** (spec 07): `POST /api/inlays/:id/starters` with `{ starter, x, y }` returns a named cluster and its tiles (`newStarter` in `shared`, on the seed's grid), laid at the centre of the view the same optimistic way as a single tile. Once confirmed, the camera fits the new scene, focus moves to the first tile, a `role=status` notice says "Laid: <preset>", and the cluster's First plate starts generating. Laid clusters are stored with laid tiles; on an inlay with no seeded tiles, Reset scene reads "Back to the empty void".
- **Extrude by click** (spec 03 simplified demo, spec 02 beads, spec 12 ⌥ + arrow): hovering a tile in Interactive shows an 8px accent bead at the midpoint of each edge whose ghost would not cover another tile (`utils/extrude.ts`: `ghostFor`, `freeSides`). A bead, or ⌥ + arrow on a focused tile, lays a dashed ghost one 8px seam from that edge, sized from the parent as in the demo (east and west 0.6 of the width, north and south 132/196 of the height), and shows the Image, Thought and Mood pills at its centre. A pick lays the tile through the same optimistic path, with the ghost's size, the parent's cluster and the demo titles ("New image inlay", "New thought inlay", "New moodboard"). Esc, Tab or a click outside cancels. `useMenuKeys` gives the picker and the radial menu the same keys. From a floating tile, the two become a new cluster, as in spec 04 ("Joined: one cluster") and the promo reel ("two tiles become a cluster"): `POST /api/inlays/:id/clusters` makes "Untitled cluster" around the parent, then the new tile is laid into it. The parent's new cluster is kept with the other edits (`joined`, by tile id), so seeded tiles can join too; it's one step on the undo stack, and a refusal rolls back both. Clusters can't be renamed yet.
- **Drag to extrude** (spec 04): pressing a bead and moving past 3px pulls the ghost out 1:1 with the pointer, less the seam, reading "Pulling: w × h". Within 12 screen pixels of a ratio (1:1 square, 4:5 portrait, 3:2 landscape, 16:9 widescreen, 2:1 banner, 9:16 tall, on the parent's side length) it snaps and reads e.g. "1:1 · 200 × 200 · Snapping to square" (`dragGhost`). It never grows past `roomToward` (one seam short of the next tile in its path, at most 1200). On release, a ghost under 40px goes away; otherwise it locks with a 4% overshoot (radius 16 to 12) and the kind pills rise. Joining a cluster shows "Joined: one cluster". The snap guides of frame 03 aren't drawn.
- **Search and teleport** (spec 06): ⌘K or Ctrl+K (anywhere), `/` (outside text fields) or the header Search pill opens the omnibar, a combobox over a listbox (`Omnibar`). It searches tiles by title, then beats (as "line n"), prompt, style chips and mood label, one result per tile with title matches first, and lists clusters that match by name or hold a match. The matching lives in `shared/search.ts`, so the api and the client run the same code. The api searches the stored inlay (`GET /api/inlays/:id/search`, through `useInlaySearch`: 150ms after typing stops, the last results kept while the next load, a stale request cancelled); tiles and clusters laid in this browser are searched locally and merged in (`utils/search.ts`), shown where the tiles are now, and stored tiles deleted here are left out. "Searching…" shows until the first answer; Enter pressed before it arrives chooses the first result when it does. If the api fails, a message says so and the laid tiles are still searched. Results show "n results · n clusters", group as Inlays and Clusters, and mark the match. Arrow keys move (`aria-activedescendant`), Enter chooses (the first result by default), Esc or a click outside closes. Hovering or arrowing to a tile result rings the real tile behind (`data-previewed`), and the canvas behind blurs 4px otherwise. Choosing a tile flies the camera to it (`useCamera.flyTo`, 420ms ease-out, cut short by any user move, instant with reduced motion) and focuses it on landing; choosing a cluster frames it whole. The Broadcast commands group isn't built.
- **Delete and spatial undo** (spec 12, the spatial stack): Delete or Backspace on a focused tile (Interactive only, never from inside its controls) deletes it, moves focus to a neighbour and shows "Deleted <title>" with an Undo button. A laid tile is dropped; a seeded one is hidden (its id is stored with the laid tiles in localStorage), so Reset scene brings it back. ⌘Z (outside text fields) undoes the last layout change: a laid tile, an extrusion, a preset or a delete; ⇧⌘Z or Ctrl+Y redoes it. A new change clears the redo list. The stack lasts the session (`useLaidTiles`: `remove`, `undo`, `redo`). The local stack inside a tile isn't built.
- **Filaments** (spec 05): a link is `{id, from, to}` (`LinkSchema`); the inlay detail carries seeded links (the Descent moodboard feeds the Chamber plate), and links drawn or cut by the user are kept in localStorage with the other edits, on the spatial undo stack. In the Interactive tier a hovered tile shows docking ports, two a side at the quarters of each edge (`utils/filaments.ts`), clear of the extrude beads at the midpoints (the design asks for four a side on a 64px rhythm, which doesn't fit shorter tiles). As in the design's section 05 drawings, a dormant port is a 14 × 34 recess milled into the rim (10px of it inside the tile), dark at its edges and grey through the middle; within 64px of the pointer the nearest one lights: an accent fill, a 4 × 18 ink core and a 22px bloom. Dragging from one draws a rubber-band bezier, and releasing over another tile links the two; L on a focused tile does the same from the keyboard (arrows aim, Enter links, Esc cancels). Linking a pair that's already linked unlinks it. A filament seats in the closest pair of facing ports and ends inside their lit pads (no end-cap), is drawn in `--accent` above the tiles with a dash drifting along it (2.6s), and runs one bright pulse on connect (380ms); with reduced motion it's a static lit line. A filament whose tile is deleted is hidden until the delete is undone. Not built: ports moving to a cluster's shared seam, and the "unlinked, snapshot kept" state.
- **Moving clusters and tiles** (spec 01: "the cluster moves as one body"): at all zoom tiers (moving is layout, not a tile control), pressing a cluster's label or a floating tile's header and dragging moves the body 1:1 with the pointer; tiles in a cluster never move on their own. ⇧ + arrow on a focused tile moves its body one 30px grid step, keeping focus. On release the move is checked against the other bodies (each cluster with its 24px bed, each floating tile; `utils/move.ts`): one that would overlap springs back with "No room there", otherwise it is one step on the ⌘Z stack ("Moved <name>"). New positions are stored by tile id with the other edits in localStorage, so seeded tiles move too; Reset scene puts them back. Filaments re-seat as their tiles move. Not built: dragging a tile into or out of a cluster (the bento snap) and minimising clusters. Only what can be dragged shows the grab hand: a cluster's label and a floating tile's header. Text on the canvas isn't selectable (`user-select: none`), so a drag never highlights it; text fields still are.
- **Dock** (spec 03): the bottom-centre toolbar, `role="toolbar"` with toggle buttons, styled from the design's markup (the current tool on the veil in ink, a 1px ink divider before Map). The design draws the tools but gives them no behaviour (the mockup has no handlers on them), so this build's are: Select (V) is the canvas as it was; Pan (H, or Space held, which springs back on release) makes tile content ignore presses (`pointer-events: none` on the canvas layer) so a drag anywhere pans; Link does the same and turns a press on a tile into a filament from its nearest port, hit-tested by geometry, ending on the tile under the release. The tool isn't saved. Map (M) is a toggle rather than a tool: it shows **Altitude**, the radar from section 10, as the design draws it: a 320px panel above the readout with a `N CLUSTERS · N TILES` count and a 186px map on obsidian. Tiles are drawn as small veil blocks with each cluster's name above them (a button that flies to the cluster, as search does); a queued or refining tile gets a 5px accent dot and a failed one turns `--signal` with FAILED over it; the view is the YOU box. Live statuses come from the polled jobs in the query cache (`useJobStates`; a job id names its tile). The map fits the scene and the view together (`utils/radar.ts`), so YOU stays on it; a press flies the view to centre there at the current zoom (`centreOn` in `useCamera`), and a drag moves it live. The open state isn't saved. As the design says, the tools dim until there's something to select (no tiles). Labels drop to icons below 1180px wide so the dock clears the readouts, and it moves above them on phones. **Lasso** draws a dashed accent loop (in window pixels, kept in a ref so fast pointer moves aren't lost between renders); on release the tiles whose centres it encloses are selected (`utils/lasso.ts`, even-odd rule), ⇧ adds to the selection, and the tool returns to Select so the selection can be moved straight away. S on a focused tile and ⇧ click toggle a tile, ⌘A selects all, Esc or a press on bare canvas clears. Selected tiles wear the design's Selected state (section 04): the pill reads SELECTED in ink, and four 6px `--ink-2` squares mark the corners (drawn in the canvas layer, since tiles clip their overflow). With a selection, ⇧ arrows and a drag on any selected body move all of the selected bodies together (a cluster tile brings its cluster, as a single move does), and ⌫ deletes the selected tiles as one `batch` step on the undo stack. The selection isn't saved.
- **Off-screen markers** (spec 03 and 10): a cluster wholly out of view gets a marker on the screen edge where a ray from the view's centre to the cluster's centre leaves the screen (`utils/offscreen.ts`), kept clear of the header, dock and readouts, with markers sharing an edge spaced apart. As the design draws them, a side marker is the name over `1400PX EAST · 8 TILES` with an accent chevron on the outer side, and a top or bottom one is a compact chevron and `NAME · 620PX`. The distance is in canvas pixels from the view's edge to the cluster's (rounded to tens), so it doesn't change with zoom. Pressing a marker flies to the cluster. Floating tiles don't get markers; the design only draws them for clusters.
- **Comments** (spec 10, single user): a thread is `{id, x, y, messages: [{id, author, text, at}]}` (`CommentSchema`); the inlay detail carries seeded threads (the design's note from Jordan, pinned over the shaft mouth plate). The Comment petal drops a pin at the click point and opens the card for the first message; Esc with nothing written drops it. The pin is the design's 14px silver bead and the card its 296px overlay (avatar initial, author, time ago, @mentions marked, Reply field), both counter-scaled so they keep their size at all zoom levels. Enter sends, ⇧ Enter starts a new line, Esc or a press outside closes and returns focus to the pin. The first message's accent check resolves the thread (hidden, with Undo). Starting and resolving a thread are steps on the ⌘Z stack; replies are not (they're a local edit, like a tile's). New threads, replied-to threads and resolved ids are kept with the other edits in localStorage. Pins stay at their canvas point when tiles move. The design shows one message and a placeholder Reply field, so the reply list and the composing state are this build's, in the same style. Not built: other people (authors, cursors, @mention lookup), and the Frame petal.
- **Readout** (`CameraReadout`, spec 03): the canvas point at the centre of the window and the zoom tier. The zoom button cycles the spec 08 presets (Interactive 100%, Read-only 60%, Blueprint 35%); Reset view fits the scene. In Read-only, tile controls freeze; in Blueprint, tiles become obsidian slabs that keep only their names and state.
- **Deck tile** (`DeckTile`): the creative drift dial (a `meter`), Density, Grain and Mist sliders (range inputs) and the Grade choice (a radio group). Moving a control re-grades the cluster's image plates live (spec 02): `utils/grade.ts` maps grade to colour (sodium sepia, silver grayscale), density to contrast and mist to a soft lift, with grain and mist overlays. The Canvas keeps live settings per cluster and shares them by context. Changes are local to the session, not saved yet. Floating tiles are not graded.
- **Large image tiles** (300px tall or more) show the full anatomy: prompt, the first two style chips and `+N`, `Vary` / `Upscale` / `Fork` (Upscale and Fork are disabled: not in this build) and the variation key. Smaller tiles keep a mono footer. Refining adds the design's scanning beam.
- `TileCard` renders each tile by `kind` on the tile chassis: `--s2`, radius 12, a 34px header with the title and status. At rest the status is a plain mono label in `--ink-2`; states that need attention become a pill on `--veil` with the hue on the text only.
- **Image tiles** (`ImageTile`) follow the promo reel: full-bleed image, kind label top left, title and status pill over a bottom gradient. "Make it" starts generation.
- **Generation in the client** (`useGeneration`): a mutation starts the job, then a query polls `GET /api/jobs/:id` at 500ms intervals until it is done or failed. The tile follows the design's lifecycle (spec section 09): `QUEUED` with a frosted skeleton and a sweeping beam; `REFINING 65%` with a bottom progress bar and the image's blur easing as progress climbs; `RESTING` with a single white rim flash when the image locks. A failed job, or a request that can't start (e.g. a 429), shows `NEEDS YOU` in amber with the plain-language cause, Retry, and "Prompt & variation key kept". Retry after a failed job sends it as `retryOf`.
- The api client fills Express-style path params (`fillPath`) from the shared endpoint contract.

## Testing

All unit and component tests use Vitest. Tests live in `__tests__/` folders next to the code they test.

| Layer | Tools | Scope |
|---|---|---|
| Unit | Vitest | Pure functions in `utils/` (client and api) |
| Component | Vitest, React Testing Library, MSW, jsdom | Tile states, empty canvas, omnibar |
| API | Vitest + Hono `app.request()` | Status codes, validation, query params, job lifecycle |
| E2E | Playwright | Full flows through the real client and api |

Drag, pan and extrude are left to Playwright, since jsdom has no real layout or pointer events.

Playwright runs in the locally installed Google Chrome (`channel: "chrome"`), so setup needs no browser download. Chrome must be installed (macOS, Windows or Linux x64).

E2E tests run against localhost by default (Playwright starts or reuses the dev servers). Setting `E2E_BASE_URL` points them at a deployed site, such as a Vercel preview, and skips the local servers. `VERCEL_AUTOMATION_BYPASS_SECRET` (from the environment or the git-ignored `packages/e2e/.env`), when set, is sent as the `x-vercel-protection-bypass` header to get past preview deployment protection. API-level E2E tests use Playwright's `request` fixture against the same base URL.

### Coverage

`@vitest/coverage-v8`, text and HTML reports (`coverage/` is git-ignored). Thresholds are set per folder:

| Folder | Threshold | Why |
|---|---|---|
| `src/utils/**` | 90% (lines, functions, branches, statements) | Pure logic, cheap to test fully |
| `src/components/**` | 60% (lines, functions) | Few component tests; layout and styling are not worth testing |
| Everything else | Reported, not enforced | |

```ts
// packages/client/vitest.config.ts
coverage: {
  provider: "v8",
  reporter: ["text", "html"],
  include: ["src/**"],
  exclude: ["src/**/__tests__/**", "src/main.tsx"],
  thresholds: {
    "src/utils/**": { lines: 90, functions: 90, branches: 90, statements: 90 },
    "src/components/**": { lines: 60, functions: 60 },
  },
}
```

The api config uses only the `src/utils/**` threshold.

## Linting and formatting

- **ESLint** (typescript-eslint, React hooks rules) for linting, **Prettier** for formatting.
- One shared config at the repo root for all packages.
- Chosen over Biome for familiarity and ecosystem support. Biome would replace both with one faster tool.

## Git hooks

Husky at the repo root.

- **pre-commit:** lint-staged runs ESLint and Prettier on staged files.
- **pre-push:** type check, then unit tests with coverage (fails below the thresholds above).

## Deployment

- Deployed to **Vercel** as **one project**: client and api share a domain, so production needs no CORS.
- Settings live in `vercel.json` (install, build, output directory, rewrites), not the dashboard.
- Client: static Vite build from `packages/client/dist`. `.env.production` sets `VITE_API_URL` empty, so it calls `/api/...` on the same origin.
- API: `api/index.js` at the repo root is a Vercel Function. It imports `createApp()` from the tsup bundle (`packages/api/dist/app.js`, built before functions are packaged) and exports `app.fetch` as the handler for each HTTP method. Hono 5 has no `hono/vercel` adapter, and none is needed: Vercel functions accept standard `Request` to `Response` handlers.
- A rewrite sends `/api/(.*)` to the function, so all api routes (including `/api/docs` and `/api/openapi.json`) live under `/api`.
- The in-memory store lives inside the function, so data resets on cold starts and is not shared between instances. Acceptable for a mock; seeded data keeps the demo consistent.

