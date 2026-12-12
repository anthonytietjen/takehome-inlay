import type { TileKind } from "@inlay/shared";
import type { Rect } from "./layout";

export type Side = "north" | "east" | "south" | "west";

export const SIDES: Side[] = ["north", "east", "south", "west"];

/** ⌥ + arrow extrudes toward that side (spec 12 input parity). */
export const ARROW_SIDES: Record<string, Side> = {
  ArrowUp: "north",
  ArrowRight: "east",
  ArrowDown: "south",
  ArrowLeft: "west",
};

/** Tiles in a cluster sit one 8px seam apart (spec 01: cluster gap 8). */
export const SEAM = 8;

/**
 * The ghost's share of the parent, from the spec 03 demo: a 280×196 parent extrudes
 * 168×196 east or west and 280×132 north or south.
 */
const ACROSS = 168 / 280;
const DOWN = 132 / 196;

/** The kinds the archetype picker offers, and the title each extruded tile takes. */
export const EXTRUDE_KINDS: { kind: TileKind; label: string; title: string }[] = [
  { kind: "image", label: "Image", title: "New image inlay" },
  { kind: "thought", label: "Thought", title: "New thought inlay" },
  { kind: "mood", label: "Mood", title: "New moodboard" },
];

/** The ghost tile laid against one edge of the parent, one seam away. */
export function ghostFor(parent: Rect, side: Side): Rect {
  const w = Math.round(parent.w * ACROSS);
  const h = Math.round(parent.h * DOWN);
  switch (side) {
    case "east":
      return { x: parent.x + parent.w + SEAM, y: parent.y, w, h: parent.h };
    case "west":
      return { x: parent.x - SEAM - w, y: parent.y, w, h: parent.h };
    case "south":
      return { x: parent.x, y: parent.y + parent.h + SEAM, w: parent.w, h };
    case "north":
      return { x: parent.x, y: parent.y - SEAM - h, w: parent.w, h };
  }
}

/** True when two rects share some area (touching edges don't count). */
export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** The sides of a tile with room for a ghost: it may not cover another tile. */
export function freeSides(parent: Rect & { id: string }, tiles: (Rect & { id: string })[]): Side[] {
  const others = tiles.filter((t) => t.id !== parent.id);
  return SIDES.filter((side) => {
    const ghost = ghostFor(parent, side);
    return !others.some((t) => overlaps(ghost, t));
  });
}

/** Ratios a dragged ghost snaps to (spec 04 frame 03), as width ÷ height. */
export const RATIOS = [
  { label: "1:1", name: "square", value: 1 },
  { label: "4:5", name: "portrait", value: 4 / 5 },
  { label: "3:2", name: "landscape", value: 3 / 2 },
  { label: "16:9", name: "widescreen", value: 16 / 9 },
  { label: "2:1", name: "banner", value: 2 },
  { label: "9:16", name: "tall", value: 9 / 16 },
] as const;

export type Ratio = (typeof RATIOS)[number];

/** A ghost this short along the pull is put away on release. */
export const MIN_EXTENT = 40;
/** No ghost grows past this along the pull. */
const MAX_EXTENT = 1200;

const horizontal = (side: Side) => side === "east" || side === "west";

/** The ghost against one edge of the parent, `extent` long along the pull. */
export function ghostOf(parent: Rect, side: Side, extent: number): Rect {
  switch (side) {
    case "east":
      return { x: parent.x + parent.w + SEAM, y: parent.y, w: extent, h: parent.h };
    case "west":
      return { x: parent.x - SEAM - extent, y: parent.y, w: extent, h: parent.h };
    case "south":
      return { x: parent.x, y: parent.y + parent.h + SEAM, w: parent.w, h: extent };
    case "north":
      return { x: parent.x, y: parent.y - SEAM - extent, w: parent.w, h: extent };
  }
}

/**
 * How far a ghost can grow from the parent's edge before it would come within one seam
 * of another tile in its path.
 */
export function roomToward(
  parent: Rect & { id: string },
  side: Side,
  tiles: (Rect & { id: string })[],
) {
  const reach = ghostOf(parent, side, MAX_EXTENT);
  let room = MAX_EXTENT;
  for (const t of tiles) {
    if (t.id === parent.id || !overlaps(reach, t)) continue;
    const gap = {
      east: t.x - reach.x,
      west: reach.x + reach.w - (t.x + t.w),
      south: t.y - reach.y,
      north: reach.y + reach.h - (t.y + t.h),
    }[side];
    room = Math.min(room, gap - SEAM);
  }
  return Math.max(0, room);
}

export type DraggedGhost = { ghost: Rect; ratio: Ratio | null };

/**
 * The ghost for a pull of `pull` canvas pixels from the parent's edge (spec 04): it
 * follows the pull 1:1, snaps to a ratio within `snapWithin`, and stops at `room`.
 */
export function dragGhost(
  parent: Rect,
  side: Side,
  pull: number,
  room: number,
  snapWithin: number,
): DraggedGhost {
  const raw = Math.max(0, Math.min(pull - SEAM, room));
  const cross = horizontal(side) ? parent.h : parent.w;
  let best: { ratio: Ratio; extent: number } | null = null;
  for (const ratio of RATIOS) {
    const extent = Math.round(horizontal(side) ? cross * ratio.value : cross / ratio.value);
    const distance = Math.abs(extent - raw);
    if (extent > room || distance > snapWithin) continue;
    if (!best || distance < Math.abs(best.extent - raw)) best = { ratio, extent };
  }
  const extent = best ? best.extent : Math.round(raw);
  return { ghost: ghostOf(parent, side, extent), ratio: best?.ratio ?? null };
}

/** The ghost's live readout: its size, and the ratio it snapped to. */
export function ghostLabel({ ghost, ratio }: DraggedGhost) {
  const size = `${Math.round(ghost.w)} × ${Math.round(ghost.h)}`;
  return ratio ? `${ratio.label} · ${size} · Snapping to ${ratio.name}` : `Pulling: ${size}`;
}
