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
