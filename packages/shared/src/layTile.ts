import type {
  Cluster,
  LaidStarter,
  LayStarterRequest,
  LayTileRequest,
  Starter,
  Tile,
  TileKind,
} from "./domain";

/** Default size and title for each kind of laid tile (spec 03, radial menu). */
export const TILE_DEFAULTS: Record<TileKind, { title: string; w: number; h: number }> = {
  image: { title: "Untitled plate", w: 288, h: 200 },
  thought: { title: "Untitled note", w: 268, h: 188 },
  mood: { title: "Untitled moodboard", w: 316, h: 188 },
  deck: { title: "Untitled deck", w: 592, h: 156 },
};

/**
 * Like job ids, laid tile ids carry what any api instance needs to know:
 * new-<kind>-<time in base 36><random>. So a tile laid on one Vercel function
 * can be generated on another, with no shared store.
 */
const LAID_ID = /^new-(image|thought|mood|deck)-[0-9a-z]+$/;

/** The kind a laid tile's id names, or null for an id this api didn't lay. */
export function laidTileKind(id: string): TileKind | null {
  const match = id.match(LAID_ID);
  return match ? (match[1] as TileKind) : null;
}

/** Time in base 36 plus four random characters: unique enough for laid ids. */
function stamp(now: number, random: () => number) {
  const suffix = Math.floor(random() * 36 ** 4)
    .toString(36)
    .padStart(4, "0");
  return `${now.toString(36)}${suffix}`;
}

/**
 * A fresh tile of the requested kind, centred on the given point. Unless given, it
 * floats (no cluster) with the kind's default size and title.
 */
export function newTile(
  { kind, x, y, ...given }: LayTileRequest,
  now: number = Date.now(),
  random: () => number = Math.random,
): Tile {
  const defaults = TILE_DEFAULTS[kind];
  const { title = defaults.title, w = defaults.w, h = defaults.h, clusterId = null } = given;
  const base = {
    id: `new-${kind}-${stamp(now, random)}`,
    clusterId,
    title,
    status: "resting" as const,
    x: Math.round(x - w / 2),
    y: Math.round(y - h / 2),
    w,
    h,
  };
  switch (kind) {
    case "image":
      return {
        ...base,
        kind,
        content: {
          prompt: "",
          chips: [],
          aspectRatio: "16:9",
          variationKey: Math.floor(random() * 10_000),
          imageUrl: null,
        },
      };
    case "thought":
      return { ...base, kind, content: { beats: [] } };
    case "mood":
      return { ...base, kind, content: { label: "0 pins", pins: [], totalPins: 0 } };
    case "deck":
      return {
        ...base,
        kind,
        content: { drift: 0.42, density: 0.5, grain: 0.3, mist: 0.2, grade: "neutral" },
      };
  }
}

/** The presets' names, as the first-run buttons and the laid clusters show them. */
export const STARTER_NAMES: Record<Starter, string> = {
  story: "Story outline & script",
  moodboard: "Moodboard & aesthetic deck",
  freeform: "Freeform concept board",
};

const MOOD_PINS = [
  "/images/mood-wet-stone.png",
  "/images/mood-corrugated-shadow.png",
  "/images/mood-sodium-glow.png",
  "/images/mood-crystals.png",
].map((imageUrl) => ({ imageUrl }));

type StarterTile = { kind: TileKind; title: string; x: number; y: number; w: number; h: number };

/** Each preset's tiles, on the same grid as the seed (columns 268 or 316, gap 8). */
const STARTER_TILES: Record<Starter, StarterTile[]> = {
  story: [
    { kind: "thought", title: "Outline", x: 0, y: 0, w: 268, h: 398 },
    { kind: "image", title: "First plate", x: 276, y: 0, w: 316, h: 398 },
    { kind: "thought", title: "Script: scene 1", x: 600, y: 0, w: 316, h: 398 },
  ],
  moodboard: [
    { kind: "mood", title: "Style reference", x: 0, y: 0, w: 316, h: 188 },
    { kind: "image", title: "Key frame", x: 324, y: 0, w: 268, h: 398 },
    { kind: "image", title: "First plate", x: 0, y: 196, w: 316, h: 202 },
    { kind: "deck", title: "Cluster deck", x: 0, y: 406, w: 592, h: 156 },
  ],
  freeform: [
    { kind: "thought", title: "Outline", x: 0, y: 0, w: 268, h: 398 },
    { kind: "image", title: "First plate", x: 276, y: 0, w: 316, h: 398 },
    { kind: "mood", title: "Style reference", x: 600, y: 0, w: 316, h: 188 },
    { kind: "deck", title: "Cluster deck", x: 0, y: 406, w: 592, h: 156 },
  ],
};

const PROMPTS: Record<string, string> = {
  "First plate": "an establishing shot, low key light, volumetric mist",
  "Key frame": "one figure in a doorway, sodium light, 35mm film",
};

const BEATS: Record<string, string[]> = {
  Outline: ["Opening image", "The turn", "The descent", "Closing image"],
  "Script: scene 1": ["INT. Somewhere: night", "A line of action", "A first line of dialogue"],
};

/**
 * A preset's starter cluster (spec 07), named after the preset and centred on the
 * given point. Each tile is laid like a radial-menu tile, then placed and titled.
 */
export function newStarter(
  { starter, x, y }: LayStarterRequest,
  now: number = Date.now(),
  random: () => number = Math.random,
): LaidStarter {
  const specs = STARTER_TILES[starter];
  const width = Math.max(...specs.map((t) => t.x + t.w));
  const height = Math.max(...specs.map((t) => t.y + t.h));
  const left = Math.round(x - width / 2);
  const top = Math.round(y - height / 2);
  const cluster = newCluster(STARTER_NAMES[starter], now, random);

  const tiles = specs.map((spec): Tile => {
    const tile = newTile({ kind: spec.kind, x: 0, y: 0 }, now, random);
    const placed = {
      ...tile,
      clusterId: cluster.id,
      title: spec.title,
      x: left + spec.x,
      y: top + spec.y,
      w: spec.w,
      h: spec.h,
    };
    switch (placed.kind) {
      case "thought":
        return { ...placed, content: { beats: BEATS[spec.title] ?? [] } };
      case "mood":
        return {
          ...placed,
          content: { label: "Style reference", pins: MOOD_PINS, totalPins: MOOD_PINS.length },
        };
      case "image":
        return { ...placed, content: { ...placed.content, prompt: PROMPTS[spec.title] ?? "" } };
      default:
        return placed;
    }
  });
  return { clusters: [cluster], tiles };
}

/** A new cluster with a stamped id, as `POST /api/inlays/:id/clusters` makes it. */
export function newCluster(
  name: string,
  now: number = Date.now(),
  random: () => number = Math.random,
): Cluster {
  return { id: `new-cluster-${stamp(now, random)}`, name };
}
