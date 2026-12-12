import type { LayTileRequest, Tile, TileKind } from "./domain";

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

/** A fresh tile of the requested kind, floating (no cluster), centred on the given point. */
export function newTile(
  { kind, x, y }: LayTileRequest,
  now: number = Date.now(),
  random: () => number = Math.random,
): Tile {
  const { title, w, h } = TILE_DEFAULTS[kind];
  const suffix = Math.floor(random() * 36 ** 4)
    .toString(36)
    .padStart(4, "0");
  const base = {
    id: `new-${kind}-${now.toString(36)}${suffix}`,
    clusterId: null,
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
