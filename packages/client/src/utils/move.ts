import { overlaps } from "./extrude";
import { boundsOf, type Rect } from "./layout";

type Placed = Rect & { id: string; clusterId: string | null };

/** One grid step on the canvas, for ⇧ + arrow moves. */
export const MOVE_STEP = 30;

/** Room kept around a cluster's tiles: its bed. */
const BED = 24;

/** What moves with a tile: its whole cluster, or just itself when floating. */
export function bodyOf<T extends Placed>(tile: T, tiles: T[]): T[] {
  return tile.clusterId ? tiles.filter((t) => t.clusterId === tile.clusterId) : [tile];
}

/** The space a body takes up: a cluster with its bed, or a floating tile's own rect. */
const footprint = (members: Placed[]) => boundsOf(members, members[0]?.clusterId ? BED : 0);

/** The other bodies on the canvas: each cluster, and each floating tile. */
function otherBodies(members: Placed[], tiles: Placed[]): Placed[][] {
  const moving = new Set(members.map((t) => t.id));
  const groups = new Map<string, Placed[]>();
  for (const t of tiles) {
    if (moving.has(t.id)) continue;
    const key = t.clusterId ?? `tile:${t.id}`;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  return [...groups.values()];
}

/** Whether moving a body by dx, dy would overlap another body. */
export function blocked(members: Placed[], dx: number, dy: number, tiles: Placed[]): boolean {
  const at = footprint(members);
  const moved = { ...at, x: at.x + dx, y: at.y + dy };
  return otherBodies(members, tiles).some((other) => overlaps(moved, footprint(other)));
}

/** Where each member lands after a move, rounded to whole canvas pixels. */
export const shifted = (members: Placed[], dx: number, dy: number) =>
  members.map((t) => ({ id: t.id, x: Math.round(t.x + dx), y: Math.round(t.y + dy) }));
