# Inlay: design and build spec

Source: `Inlay Design System.html` ("Design handoff · Build specification · v1.0"), converted to Markdown.
The exercise brief is `Technical Exercise - Full Stack Developer (Inlay).pdf`; see [Exercise brief](#exercise-brief-summary) at the end.

Notes on this conversion:

- The source page is a bundled single-file export that only renders with JavaScript. Its text, CSS tokens, demo logic and images were unpacked into this file and `packages/client/public/images/`.
- The source puts a long dash inside titles. This spec writes those with a colon instead ("Act I: The Descent").
- The bundle also contains a generic base stylesheet ("Nocturne", Inter font, `--color-*` tokens). It is not part of Inlay. **Use only the Inlay tokens below** (Geist, `--void`, `--s1`, ...).

---

## What Inlay is

> A spatial canvas for building a creative project out of generated pieces.

Inlay is an infinite dark canvas on which a creative team lays **tiles** (generated images, written outlines, reference boards) and locks them edge to edge into **clusters**. New tiles are made by pulling them out of the edge of an existing one, so the board grows the way the thinking does.

All sample content in the design is one project: a short film, *The Descent*, in which a character named Mara descends a mine shaft.

### Vocabulary (enforced in copy)

| Term | Meaning |
|---|---|
| **Tile** | The atomic container. One archetype, one conceptual unit of work (a plate, an outline, a board). Never called a card. Archetypes: Image Tile, Thought Tile, Mood Tile, Deck Tile. |
| **Cluster** | A contiguous, edge-locked assembly of tiles sharing one scope and one bed. Tiles inside a cluster share seams; the cluster moves as one body. Named, draggable, minimisable. |
| **Inlay** | The workspace itself ("open the Descent inlay"). Also the verb for placing a tile ("lay an inlay", "inlay a tile, extrude east"). |
| **Canvas** | Names the spatial surface only. The document is an inlay. |

Retired words, do not use in UI copy: **card, node, spawn, board**.

---

## 01. Foundations

Near-black, borderless, tightly set. Depth comes from four ground steps and translucent white, never from outlines or cast shadows. White is the primary voice; blurple means state; amber means a human has to decide something.

Nothing in the build may use a value that is not listed here.

### CSS tokens (verbatim from the source)

```css
:root {
  --void: #010004;  --obs: #0A0A0D;  --s1: #1A1A1D;  --s2: #323135;
  --veil: rgba(255,255,255,.10);  --veil-2: rgba(255,255,255,.22);  --veil-3: rgba(255,255,255,.06);
  --ink: #FFFFFF;  --ink-2: #A8A8A8;
  --accent: #9184D9;  --signal: #E8A33D;
  --divider: rgba(255,255,255,.09);
  --font: "Geist", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "Geist Mono", ui-monospace, monospace;
  --ease: cubic-bezier(.16,1,.3,1);
  --r-sm: 8px;  --r-md: 12px;
}
html { background: var(--void); }
body {
  margin: 0; min-height: 100%;
  background: var(--void); color: var(--ink);
  font-family: var(--font); letter-spacing: -.02em;
  -webkit-font-smoothing: antialiased;
}
```

### Ground: four steps

| Token | Value | Use |
|---|---|---|
| `--void` | `#010004` | The canvas void, behind everything. Not pure black: it carries a trace of violet, so blurple and rendered plates sit *in* it rather than on it. |
| `--obs` | `#0A0A0D` | Artboard and sheet ground. |
| `--s1` | `#1A1A1D` | Cluster bed, dialog, overlay surface. |
| `--s2` | `#323135` | Tile surface. Raised, and the hover step. |

Nesting one level equals one step up the ramp. If two things must read as separate, move one a step; never add a border. There is no fifth grey.

### Translucency

| Token | Value | Use |
|---|---|---|
| `--veil` | white 10% | Chips, pills, tags, inline controls. |
| `--veil-2` | white 22% | Hover, tracks, ghost fills. |
| `--veil-3` | white 6% | Inset wells. |

Translucent fills replace any further greys. They pick up whatever sits behind them, so one pill reads correctly on an empty bed and over a rendered plate alike. Never tint them.

### Ink: two values

| Token | Value | Use |
|---|---|---|
| `--ink` | `#FFFFFF` | Primary text, primary fills. |
| `--ink-2` | `#A8A8A8` | Metadata, descriptions, resting state. |

No ramp. Nothing readable goes below `--ink-2`. The smallest sans is 14px and the smallest mono is 12px.

### Colour: two hues, both reserved

| Token | Value | Use |
|---|---|---|
| `--accent` | `#9184D9` (blurple) | **State only.** Selection, focus, filaments, docking ports, extrude beads, linked references, the lay flash, the refining pill. |
| `--signal` | `#E8A33D` (amber) | **A human must decide.** Failed generation, unlinked reference, offline. Never a fill larger than a pill. |

White is the accent. Primary buttons, emphasis, active tools and current values are white. If a blurple element does not indicate a state, it is wrong: make it white or `--ink-2`.

Status pills: `RESTING` (ink-2 text), `REFINING` (accent text), `NEEDS YOU` (signal text). Both hues sit at full strength on a `--veil` fill. The fill never takes the hue.

### Type: Geist and Geist Mono

Weights 400 and 500 only. Nothing is bold. Tracking is negative except on the uppercase mono label.

| Style | Size / weight / tracking / line height | Sample |
|---|---|---|
| Display | 56 / 400 / -0.05em / 1.0 | Lay your first inlay |
| Section | 48 / 400 / -0.05em / 1.0 | Act I: The Descent |
| Title | 32 / 400 / -0.05em / 1.2 | Chassis and tile anatomy |
| Subtitle | 24 / 400 / -0.05em / 1.2 | Shaft mouth, dusk |
| Lead | 18 / 400 / -0.04em / 1.4 | The primary creation gesture, frame by frame. |
| Body | 16 / 400 / -0.02em / 1.4 | Keep the subject warm and the ambience cool violet. |
| Caption | 14 / 400 / -0.02em / 1.4 | Sans floor. Nothing smaller in sans. |
| Button | 14 / 500 / -0.02em / 1.0 | Lay it |
| Mono label | 12 / 500 / +0.08em / 1.2, uppercase, Geist Mono | STYLE REFERENCE |
| Mono data | 14 / 400 / 0 / 1.4, Geist Mono | X 1240 · Y -840 · KEY 4471 |

The mono label is the only positive tracking in the system. At chapter and sheet level it takes a forward-slash prefix: `/ 04`.

Both fonts are free: `npm i geist` (Vercel), or Google Fonts.

### Space

| Value | Use |
|---|---|
| 4 | Hairline gaps, icon padding |
| 8 | Between tiles in a bed |
| 12 | Inline control gaps |
| 16 | Inside a tile |
| 24 | Cluster padding |
| 32 | Between sheets |
| 48 | Chapter header to content |
| 64 | Sheet padding |
| 100 | Page gutter, section padding |

Content container is 1240 inside a 1440 frame. No value off this scale.

### Radius

| Value | Use |
|---|---|
| 8 | Controls, chips, pills, 1×1 tiles |
| 12 | Tiles, clusters, sheets, plates |
| 999 | Capsules |
| 50% | Dots, avatars, beads |

Large surfaces do not get large corners.

### Elevation is the ground ramp

`obs → s1 → s2 → +veil`. There is no shadow scale.

One exception: true overlays (dialog, omnibar, radial menu, comment thread) may cast `0 24px 64px -24px rgba(0,0,0,.8)`.

### The one border

A single rule exists: `--divider`, white at 9%, fading to transparent 48px from each end. Used for freestanding rules, table row rules, and the seam inside a joined cluster.

```css
.rule {
  height: 1px; border: 0;
  background: linear-gradient(to right,
    transparent, var(--divider) 48px,
    var(--divider) calc(100% - 48px), transparent);
}
```

Status rings and the seed ring are drawn as radial gradients or SVG strokes, never as borders.

### Media

Images bleed to their container's own corner rather than sitting inset in padding. Where a plate meets a caption or the ground, fade it with a scrim. That scrim is the only gradient in the system besides the fading rule.

### Canvas ground

The reference canvas draws a dot grid on `--void` that pans with the content:

```css
background-image: radial-gradient(circle at 1px 1px, rgba(150,154,171,.2) 1px, transparent 0);
background-position: <panX>px <panY>px;
```

(Alternative in the source: a hairline grid using `rgba(150,154,171,.11)` lines, or none. Dots is the default.)

### Component contract

| Component | Spec |
|---|---|
| **Button** | Height 46 · radius 8 · padding 0 18 · 14/500/-0.02em. Primary: `--ink` fill, `--void` text. Secondary: `--veil` fill, `--ink` text. Ghost: transparent, `--ink-2`, rising to `--ink` on hover. |
| **Pill** | Height 32 · radius 8 · padding 0 14 · mono label. Fill is always `--veil`. Text `--ink` when active, `--ink-2` at rest; state hues colour the text only. |
| **Tile** | `--s2` · radius 12 (8 at 1×1) · padding 16. No border, no shadow. |
| **Cluster** | `--s1` · radius 12 · padding 24 · gap 8. Joined tiles share one seam drawn with `--divider`. |
| **Field** | `--veil` fill · radius 8 · height 46 · caret `--accent`. Focus rises to `--veil-2` plus a 1px `--accent` ring. |
| **Table** | No vertical rules · row height 48 · header set as a mono label in `--ink-2`. |
| **Dialog** | `--s1` · radius 12 · padding 32 · the one permitted shadow. |

---

## 02. Chassis and tile anatomy

Three archetypes are shown at rest in this chapter (a fourth, the Deck Tile, appears on the reference canvas).

### Image Tile (generative image)

Example: **"Descent: plate 04"**, status `RESTING`, overflow `···`.

- Image plate, bleeding to the tile's corners (sample: `images/shaft-mouth-dusk.png`).
- Prompt text: *"the lamp seen from below, dust suspended in the beam"*.
- Style chips: `35mm Film`, `Low Key`, `+2` (overflow count).
- Aspect ratio options: `16:9`, `1:1`, `9:16`, `4:5`.
- Actions: `VARY`, `UPSCALE`, `FORK`. Mono data: `KEY 0912` (variation key / seed).

### Thought Tile (synaptic thought)

Example: **"Descent: voice notes"**, status `RESTING`.

- A bulleted outline:
  - She narrates the descent to a radio nobody answers
  - Voice is flat, procedural: depth, air mix, time
  - The only tell is her breathing *(with a `SPIN OFF` action on the line)*
  - Sub-bullet: the log slate fills the first minute
  - no score until 400m
- Footer: `4 BEATS · 2 SPUN OFF`.

"Spin off" turns a line into its own tile.

### Mood Tile (curated moodboard)

Example: **"Sodium & stone"**, pill `STYLE REFERENCE`.

- A grid of reference images (samples: `images/mood-*.png`).
- Footer: `19 PINS`, `LINKED · 2`, and a drop zone `DROP TO PIN`.

### Deck Tile (control deck)

Example on the reference canvas: **"Cluster Deck: Act I grade"**, `3 CONTEXTS`.

- A main dial/value: `.42` `CREATIVE DRIFT`.
- Sliders: `DENSITY`, `GRAIN`, `MIST`.
- `GRADE` segmented choice: `Sodium`, `Neutral`, `Silver`.
- Moving a slider re-grades the linked image plates live.

### Tile anatomy

| Part | Spec |
|---|---|
| Header | 32px: drag grip, title, mono status pill, overflow `···` |
| Rim | None. Separation is the ground step, `--s1` bed to `--s2` tile |
| Body | Flat `--s2`, padding 16. No gradient |
| Radius | 12 · 8 at 1×1 · flush 0 on a joined edge |
| Seam | `--divider`, white 9%, one rule shared between tiles |
| Lifted | One step up the ramp: `--s2` plus `--veil`. No shadow |
| Beads | 8px `--accent`, 4 cardinal (edge midpoints), fade in 120ms |

### Tile states (Image Tile)

| State | Pill | Notes |
|---|---|---|
| Default | `RESTING` | |
| Hover | `RESTING` | Extrude beads fade in on the edges |
| Selected | `SELECTED` | Accent selection treatment |
| Refining | `REFINING 41%` | Progress percentage in the pill (accent text) |
| Empty / laid | `EMPTY` | Title "Untitled inlay", prompt `PICK AN ARCHETYPE` |

---

## 03. Reference canvas (the target build)

The source shows an interactive mockup at **1440×900**: drag the ground to pan, right-click for the radial menu, hover a tile edge for extrude beads, ⌘K for search.

### App chrome

- **Top left:** wordmark `Inlay`, then the inlay name `Descent: concept board`.
- **Top right:** sync capsule `SYNCED TO CLOUD`; search pill `Search canvas` with `⌘K`; a status summary `1 TILE REFINING`.
- **Bottom toolbar (dock):** `Select`, `Pan`, `Lasso`, `Link`, `Map`.
- **Bottom readout (mono data):** canvas coordinates `X: 412  Y: -180`, zoom tier name and percent (`INTERACTIVE 100%`, `READ-ONLY 60%`, `BLUEPRINT 35%`), shortcut `⇧1`. The coordinates update as you pan.
- **Off-screen hint:** an edge marker `Act II: Ascent · 1400PX EAST` pointing to a cluster outside the viewport.

### Contents of the sample scene

Cluster **"Act I: The Descent"**, `6 TILES`:

1. **Thought Tile "Act I: Beats"**, `RESTING`, `LINKED · 2`, `5 BEATS`:
   - Cold open: the shaft mouth at dusk, lamp the only warm thing for a mile
   - Mara descends alone: four hundred metres *(`BRANCH` action)*
   - Radio dies at the halfway mark
   - The chamber: something down there is already lit
   - Cut to black on the lamp failing
2. **Image Tile "EXT. Shaft Mouth: Dusk"**, `REFINING 65%`:
   - Prompt: *"a mining shaft mouth at dusk, one sodium lamp, volumetric mist"*
   - Chips: `35mm Film`, `Volumetric Mist`, `+3`
   - Actions: `Vary`, `Upscale`, `Fork`
   - Versions `v1 v2 v3`, resolution `4K`, comment count `◇ 1`
   - Model picker `FLUX.1 · EXP ⌄`, `VARIATION KEY 4471`
3. **Mood Tile "Sodium & stone"**, `STYLE REFERENCE`, `+17` more pins.
4. **Image Tile "Helmet lamp: CU"**, `PINNED`, `4:5`, `VARIATION KEY 1188`, `v3` (`images/helmet-lamp-cu.png`).
5. **Deck Tile "Cluster Deck: Act I grade"** (see 02).
6. A ghost slot labelled `JOINS THE RIGHT EDGE`.

Outside the cluster: **Image Tile "Chamber: variants"**, `RESTING`, labelled `FLOATING: NOT JOINED` (288×200 at x 1108, y 524; `images/chamber-figure.png`).

A `RESET SCENE` control restores the demo.

### Radial menu (right-click on the canvas)

Six petals: `IMAGE TILE`, `THOUGHT TILE`, `MOOD TILE`, `DECK TILE`, `COMMENT`, `FRAME`.
Choosing one lays a new tile centred on the original click point, with a default title and a `NEW` pill:

| Petal | Kind label | Default title |
|---|---|---|
| Image tile | GENERATIVE IMAGE | Untitled plate |
| Thought tile | THOUGHT | Untitled note |
| Mood tile | MOODBOARD | Untitled moodboard |
| Deck tile | CONTROL DECK | Untitled deck |
| Comment | COMMENT | Comment |
| Frame | FRAME | Untitled frame |

### Extrude by click (simplified demo)

Hovering a tile shows the four cardinal beads (`EXTRUDE HERE`). Clicking a bead lays a ghost tile against that edge, then asks for the archetype (Image / Thought / Mood). Ghost sizes in the demo for a 280×196 parent: east/west 168×196, north/south 280×132. Default titles: "New image inlay", "New thought inlay", "New moodboard".

### Demo omnibar

Query `shaft` → `4 RESULTS`:

| Result | Context | Action / coords |
|---|---|---|
| EXT. Shaft Mouth: Dusk | Act I: The Descent | `FLY THERE ↵` |
| Shaft lining: texture refs | Act I: The Descent · moodboard · 19 pins | X 412 · Y -180 |
| "…down the shaft, the radio dies" | Act I: Beats · thought inlay · line 3 | X 96 · Y -180 |

`Escape` closes the omnibar and the radial menu. `⌘K` / `Ctrl+K` toggles the omnibar.

---

## 04. Creating a tile: the extrude gesture

The primary creation gesture. All tiles except the first are made this way.

| Frame | Name | Behaviour |
|---|---|---|
| 01 | Bead wakes | Inside **48px** of an edge, the bead glides in and takes a liquid-silver glow. Nothing else on the tile changes. Readout: `PROXIMITY 48PX`. |
| 02 | Drag outward | A translucent ghost frame follows the pointer 1:1: hairline dashes, faint accent fill, live dimensions (`PULLING: 74 × 126`). The parent tile does not move. |
| 03 | Ghost snaps to ratio | Within **12px** of a bento ratio the ghost locks to it, guides extend to the cluster edges, and the readout switches from raw size to the named ratio (`1:1 · 126 × 126 · SNAPPING TO SQUARE`). |
| 04 | Lock and choose | Release: 4% overshoot, corner radius eases 16 → 12px as it joins the bed, a single seam appears, and an archetype pill (`Image` / `Note` / `Mood`) rises at the seam 90ms later. Status: `JOINED: ONE CLUSTER`. |

---

## 05. Filaments and docking ports

Filaments are reference links between two tiles (e.g. a moodboard feeding an image's style).

| State | Behaviour |
|---|---|
| Dormant | A recess milled into the rim. Reads as absence, not a button: 14×34, inner shadow, no light. |
| Lit on approach | Within **64px** the pad fills with liquid silver and throws a 22px bloom. This is the only grab target for a filament. |
| Seated | The filament ends inside the pad, no floating end-cap. One bright pulse on connect, then idle drift. |

- Four ports a side, spaced on the same 64px rhythm as the extrude beads. Beads sit at edge midpoints, ports at the quarters, so the two never collide.
- Inside a cluster the ports move to the shared seam and read as a single flush contact strip; detached tiles carry them on the outer rim.
- Filaments are drawn in `--accent`.

---

## 06. Search and teleport

The omnibar: ranked results across tile content, and one camera move to carry the viewport to a result.

### Result layout

Query `shaft` → `4 RESULTS · 2 CLUSTERS`, grouped:

- **INLAYS** (tiles)
  - EXT. Shaft Mouth: Dusk · Act I: The Descent · generative image · synthesizing · `TELEPORT ↵`
  - Shaft lining: texture refs · Act I: The Descent · moodboard · 19 pins · `X 412 · Y -180`
  - "…down the **shaft**, the radio dies" · Act I: Beats · thought inlay · line 3 · `X 96 · Y -180` (match highlighted)
- **CLUSTERS**
  - Act I: The Descent · 6 inlays · last touched 4m ago · `FRAME CLUSTER`
- **BROADCAST** (commands)
  - Render cluster · Act I: The Descent · `⌘↵`

Footer: `CAMERA LANDS HERE · 420ms EASE-OUT`.

### Timeline

| Time | Step | Behaviour |
|---|---|---|
| 0ms | Canvas at rest | Filaments idle-pulse. The ⌘K affordance breathes once per 6s and is the only lit chrome. |
| +120ms | Bar drops, void recedes | Omnibar (placeholder `Search or command…`) translates down 12px into place while the canvas blurs 4px and the vignette deepens to 55%. |
| +320ms | Results stagger, target lights | Rows rise in at 40ms intervals. Hovering a row rings its real tile in the dimmed ground behind (`MATCH PREVIEWED IN PLACE`). |
| +740ms | Landed and framed | Bar lifts on the first 80ms of the move, so the glide is never hidden. One ring pulse on arrival, coordinates re-stamp (`X 412 · Y -180 | 100%`), then stillness. |

One continuous move, no cut.

---

## 07. First run

The empty canvas, three starter presets, and how chrome resolves once content exists.

- Header: `Inlay` · `Untitled inlay` · sync capsule `SAVING EDITS…`.
- Centre: Display type **"Lay your first inlay"**, caption *"Right-click anywhere on the canvas, or press ⌘K"*.
- Three preset buttons:
  - `+ Story outline & script`
  - `+ Moodboard & aesthetic deck`
  - `+ Freeform concept board`
- Choosing a preset shows `LAID: <preset name>` and lays a starter cluster, e.g. an `Outline` thought tile, a `First plate` image tile (`REFINING`), a `Style reference` mood tile and a `Creative drift 0.42` deck.
- `BACK TO THE EMPTY VOID` returns to the empty state (demo control).
- The bottom toolbar (`Select`, `Pan`, `Lasso`, `Link`, `Map`) is dimmed: **tools dim until there is something to select**.

---

## 08. Zoom tiers

| Zoom | Tier | Behaviour |
|---|---|---|
| 100 to 60% | **Interactive** | Everything live: fields focusable, thumbs draggable, extrude beads and docking ports lit on approach. |
| 60 to 35% | **Read-only inspection** | Controls freeze into readouts, input borders drop away, beads and ports hide. Titles and values grow in contrast as they shrink. |
| below 35% | **Marquetry blueprint** | Tiles become obsidian slabs with specular rims; only names and state emitters survive: pulsing white for refining, amber for needs-you. The board reads as inlaid stonework. |

The demo cycles 100% → 60% → 35%, labelled `INTERACTIVE`, `READ-ONLY`, `BLUEPRINT`.

---

## 09. Generation lifecycle

Image generation, from request to delivered, plus failure.

| Step | Pill | Behaviour |
|---|---|---|
| A. Request accepted | `QUEUED` | Frosted skeleton, one specular beam sweeping the surface once per 1.7s. No numbers yet: nothing to count. |
| B. Refining | `REFINING 65%` | The blur mask retreats top-down as the image resolves. Show a percentage, never a step count. |
| C. Locked | `RESTING` | Rim flashes pure white once for 160ms, the pill cross-fades to Resting, the resolution tag (`4K`) locks into the footer. |
| Failed, recoverable | `NEEDS YOU` (amber) | Amber rim, plain-language cause: *"Generation timed out. The creative engine is momentarily busy."* Two ways out: `Retry`, `Edit parameters`. Footer: `PROMPT & VARIATION KEY KEPT`. The tile never collapses and nothing is discarded. |
| Parent deleted | `RESTING` + `UNLINKED · SNAPSHOT KEPT` (amber) | The filament springs back over 240ms, the child survives, and the last baked reference stays attached. |

Example titles: "Chamber: plate 01" through "Chamber: plate 03" (`images/chamber-empty.png`, `chamber-figure.png`).

### System health capsule

Three states, shown in the header:

- `SYNCED TO CLOUD`
- `SAVING EDITS…`
- `OFFLINE · SAVED` (amber)

**Amber appears in exactly three places:** a failed generation, an unlinked reference, and offline state. Never as a fill larger than a pill. Everything else stays on the neutral and accent ramps, so amber always means "a human needs to decide something".

---

## 10. Presence and comments

Multiplayer cursors, selection, comment threads and a radar layer.

- Example cluster "Act I: The Descent" (`3 TILES`): `Act I: Beats` (`RESTING`), `Shaft mouth: dusk` (`EDITING BY JORDAN`), `Sodium & stone` (`STYLE REFERENCE`).
- Comment thread: avatar `J`, **Jordan**, `4M AGO`: *"The lamp is doing all the work here. Can we pull the mist back 20% so the headframe silhouette reads? @mara"*, with a `Reply…` field.
- Named cursor: `Mara`.
- Header: `Inlay` · `Descent` · `OFFLINE · SAVED` · avatars `J`, `M` · `Share` button · permission `CAN EDIT`.
- Off-screen cluster marker: `Act II: Ascent · 1400PX · 8 TILES`; another: `TITLES & LOGLINE · 620PX`.
- **Altitude (radar):** a minimap overview, `4 CLUSTERS · 21 TILES`, with labelled regions `ACT I`, `ACT II`, `TITLES`, a `FAILED` marker and a `YOU` viewport marker.

---

## 11. Motion

### Easing tokens

| Token | Curve | Use |
|---|---|---|
| `ease-settle` | `cubic-bezier(.22,1,.36,1)` | Anything that lands: tiles, beads, the bar |
| `ease-glide` | `cubic-bezier(.65,0,.35,1)` | Camera moves only |
| `ease-lock` | `cubic-bezier(.34,1.4,.64,1)` | Snap overshoot, 4% max |
| `ease-breathe` | `ease-in-out`, 1.4s loop | Synthesis pulse, idle filaments |

(The reference canvas CSS also defines `--ease: cubic-bezier(.16,1,.3,1)`.)

### Durations

| Duration | Use |
|---|---|
| 120ms | Bead fade-in, pill hover |
| 180ms | Tile lift, scrim ramp |
| 220ms | Radial menu in |
| 260ms | Tile solidify from ghost |
| 420ms | Camera glide + frame |
| 600ms | Cluster reflow after insert |
| 2.4s | Synthesis scan loop |

### Rules

- Nothing fades alone: each fade carries 4 to 12px of travel.
- Only one accent-lit element animates at a time.
- The void never moves under a modal; the modal moves.

### Choreography

| Interaction | Sequence |
|---|---|
| Extrude, click | Proximity (48px) → bead scales 0.6→1 with a 120ms glow bloom → click drops a ghost at the seam → ghost solidifies 260ms while the cluster reflows 600ms → archetype pill rises 90ms later. |
| Extrude, drag | Ghost silhouette tracks the pointer 1:1 with no easing; dimension readout counts live; snap candidates flash a 1px guide at 60ms. Release → lock overshoot 4%. |
| Radial menu, right-click | Ring scales 0.86→1 over 220ms from the cursor point; the six petals stagger 18ms outward; hover swells a petal 6% and writes its name into the hub; release lays at the original click point, not the pointer. |
| Synthesis | Frosted plate → accent scan band sweeps 2.4s → blur mask retreats top-down as steps land → on completion the rim flashes once (160ms) and the status pill cross-fades to `RESTING`. |
| Filament link | Drag from a docking port draws a rubber-band bezier; on connect, a single bright pulse runs source → target in 380ms, then settles into the 2.6s idle drift. |
| Freeform → bento snap | Inside 40px of a cluster edge the tile's ground step drops, guides appear, and it magnetises the last 40px in 140ms. Radius animates 16px → 13px as it joins the bed. |

### Keyframes from the reference CSS

```css
@keyframes inlayPulse { 0%,100% { opacity: .3 } 50% { opacity: 1 } }
@keyframes inlayFlow  { to { stroke-dashoffset: -64 } }                      /* filament flow */
@keyframes inlayScan  { 0% { transform: translateY(-60%) } 100% { transform: translateY(460%) } }  /* refining scan band */
@keyframes inlayBead  { 0%,100% { transform: scale(.86) } to { opacity: 1; transform: scale(1) } }
@keyframes inlayRing  { 0% { transform: scale(.7); opacity: .85 } 100% { transform: scale(1.45); opacity: 0 } }  /* arrival ring pulse */
@keyframes inlayDrift { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-4px) } }
@keyframes inlayWheel { from { opacity: 0; transform: scale(.86) } to { opacity: 1; transform: scale(1) } }       /* radial menu */
@keyframes inlayDust  { 0% { transform: translateY(0); opacity: 0 } 20% { opacity: .7 } 100% { transform: translateY(-26px); opacity: 0 } }
```

### Promo reel cut (32s, one continuous camera)

This matches `Inlay Promo Reel.mp4`.

| Time | Shot |
|---|---|
| 0 to 3s | Black. One filament pulse crosses the frame. Title lockup fades on the void. |
| 3 to 7s | Pull back to reveal one thought inlay alone in the dark. Cursor enters, right-clicks: the wheel blooms. |
| 7 to 12s | An image inlay is laid and starts refining. Hold on the scan band; the plate sharpens. |
| 12 to 17s | Edge bead → drag-extrude a sibling east. Ghost, readout, snap. Two tiles become a cluster. |
| 17 to 21s | Moodboard drags in from off-frame and magnetises flush. Cluster reflows; six tiles now. |
| 21 to 25s | Deck slider drags: three image plates re-grade in sympathy, live. |
| 25 to 29s | ⌘K. Query types itself. Camera tears across the canvas to a distant cluster and lands. |
| 29 to 32s | Zoom out to altitude: the whole board as inlaid marquetry. Wordmark. Cut to black. |

---

## 12. Platform constraints

### Grid constraints (bento footprints)

| Footprint | Use |
|---|---|
| 1×1 | Prompt tiles, swatches, single controls |
| 2×1 | Deck tiles, outlines, banner previews |
| 2×2 | Standard image tile |
| 3×2 | Widescreen concept plate |

Below the minimum a tile enters iconic glyph mode: icon and title only, no content. A maximum footprint stops one tile owning the shared space.

### Dispatch: where a generation lands

| Action | Result |
|---|---|
| **Vary** | Stacks in place. Footer version switcher `v1 · v2 · [v3]`, scrub with `[` and `]`. Layout never moves. |
| **Upscale** | Same frame, higher texture, one white edge sweep, resolution tag locks into the footer. |
| **Fork** | Sibling tile extruded east (south if blocked), inheriting prompt, references and key, auto-linked by filament. |

### Two undo stacks

- **Spatial:** ⌘Z with the inlay or a cluster header focused: create, extrude, move, resize, delete.
- **Local:** ⌘Z inside a tile: prompt edits, slider moves, version scrubbing. Never disturbs the layout.

### Permissions

`CAN EDIT` · `CAN COMMENT` · `CAN VIEW`. Comment mode keeps pan and zoom but locks tiles; view mode limits the omnibar to flying the camera.

### Input parity: no action is mouse-only

| Action | Trackpad | Keyboard |
|---|---|---|
| Omnibar | Header pill | ⌘K or `/` |
| Extrude | Two-finger drag from edge | ⌥ + arrow |
| Radial menu | Two-finger tap | ⇧↵ |
| Pan | Two-finger glide | Arrows |
| Zoom | Pinch | `+` / `-` · ⌘0 |

### Reduced motion

- Camera flights become a cross-dissolve through black: no inertia, no travel.
- Extrusion and snap overshoot become straight opacity fades; geometry lands instantly.
- Filament pulses and refining beams become a static lit rim. State is still legible; nothing moves.

### Sound (off by default)

Opt in from the dock. When on, the palette is physical and non-electronic: a dampened stone click on snap, a soft mechanical shutter on commit, a quiet metallic chime when a generation finishes.

---

## Design assets

Unpacked from the design file into `packages/client/public/images/`, where the app serves them as mock "generated" images.

| File | Used for in the design |
|---|---|
| `shaft-mouth-dusk.png` | "EXT. Shaft Mouth: Dusk" / "Descent: plate 04" image tile |
| `helmet-lamp-cu.png` | "Helmet lamp: CU" image tile |
| `chamber-figure.png` | "Chamber: variants" / chamber plates |
| `chamber-empty.png` | Chamber plates (generation lifecycle) |
| `mood-wet-stone.png` | "Sodium & stone" moodboard pin |
| `mood-corrugated-shadow.png` | Moodboard pin |
| `mood-sodium-glow.png` | Moodboard pin |
| `mood-crystals.png` | Moodboard pin |

---

## What the design does not define

The handoff is a visual and interaction spec only. It does **not** define:

- A data model (inlay, cluster, tile, job, comment fields).
- An API or backend.
- Which features are in scope for a first build.

Those are left to the builder. Decisions belong in the README.

---

## Exercise brief summary

From `Technical Exercise - Full Stack Developer (Inlay).pdf`:

- **Deliverable:** a working prototype of Inlay with a functional frontend and a connected backend service, plus a README covering architecture, trade-offs, how to run it, and next steps.
- **Mocks:** realistic mocks are expected. Stronger submissions implement mock endpoints in a **TypeScript backend** instead of hardcoding JSON in frontend state.
- **Effort:** 1 to 3 hours. Submit within 1 week, as a private GitHub/GitLab repo (deployed link optional; `npm run dev` or `docker compose up` is fine).
- **Assessed on:**
  1. Technical proficiency and architecture: project structure, client/server separation, state management, idiomatic framework use.
  2. Backend mocking and API contract: REST/GraphQL/RPC endpoints, query params, simulated latency, error handling, schema validation.
  3. Design accuracy and UI polish: hierarchy, responsiveness, typography, spacing, loading/empty/success/error states.
  4. Project thinking: turning the concept into a usable experience and prioritising under time constraints.
  5. Code quality and DX: readability, sensible commit history, concise README.
- **Optional extras:** optimistic UI with rollback on simulated failure; offline persistence synced with the backend; keyboard-first navigation and micro-interactions; end-to-end type safety (shared TS types, Zod, tRPC).
- **Ambiguity:** make a reasonable assumption, document it in the README, keep building.
