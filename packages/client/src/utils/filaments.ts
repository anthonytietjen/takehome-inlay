import type { Link } from "@inlay/shared";
import type { Side } from "./extrude";
import type { Rect } from "./layout";

/** A docking port (spec 05): a point on a tile's rim and the side it faces. */
export type Port = { side: Side; x: number; y: number };

const NORMALS: Record<Side, { x: number; y: number }> = {
  north: { x: 0, y: -1 },
  east: { x: 1, y: 0 },
  south: { x: 0, y: 1 },
  west: { x: -1, y: 0 },
};

/**
 * The ports of a tile: two a side, at the quarters of each edge, so they never sit on
 * the extrude beads at the midpoints.
 */
export function portsOf({ x, y, w, h }: Rect): Port[] {
  return [0.25, 0.75].flatMap((f) => [
    { side: "north" as const, x: x + w * f, y },
    { side: "east" as const, x: x + w, y: y + h * f },
    { side: "south" as const, x: x + w * f, y: y + h },
    { side: "west" as const, x, y: y + h * f },
  ]);
}

/** How well a port faces a point: positive when the point is in front of it. */
const facing = (port: Port, to: { x: number; y: number }) =>
  NORMALS[port.side].x * (to.x - port.x) + NORMALS[port.side].y * (to.y - port.y);

/** The pair of ports a filament between two tiles seats in: the closest pair facing each other. */
export function anchorsFor(from: Rect, to: Rect): { a: Port; b: Port } {
  let best: { a: Port; b: Port; cost: number } | null = null;
  for (const a of portsOf(from)) {
    for (const b of portsOf(to)) {
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      // Ports turned away from the other end cost extra, so the curve leaves cleanly.
      const cost = d + (facing(a, b) < 0 ? d : 0) + (facing(b, a) < 0 ? d : 0);
      if (!best || cost < best.cost) best = { a, b, cost };
    }
  }
  return { a: best!.a, b: best!.b };
}

/** How far a pad's centre sits inside the rim: it's 14 deep, 10 of them inside the tile. */
const SEAT_DEPTH = 3;

/** Where a filament ends in a port: the middle of its pad, just inside the rim. */
export const seatOf = (port: Port): Port => ({
  ...port,
  x: port.x - NORMALS[port.side].x * SEAT_DEPTH,
  y: port.y - NORMALS[port.side].y * SEAT_DEPTH,
});

/** The port of a tile nearest a point, where a dragged filament starts. */
export function nearestPort(rect: Rect, to: { x: number; y: number }): Port {
  return portsOf(rect).reduce((best, p) =>
    Math.hypot(p.x - to.x, p.y - to.y) < Math.hypot(best.x - to.x, best.y - to.y) ? p : best,
  );
}

/**
 * A filament's bezier: it leaves each port straight out along that side, then bends
 * toward the other end. A loose end (a filament being dragged) has no side.
 */
export function filamentPath(a: Port, b: Port | { x: number; y: number }): string {
  const reach = Math.max(36, Math.hypot(b.x - a.x, b.y - a.y) * 0.4);
  const out = (p: Port | { x: number; y: number }) => {
    if (!("side" in p)) return p;
    return { x: p.x + NORMALS[p.side].x * reach, y: p.y + NORMALS[p.side].y * reach };
  };
  const c1 = out(a);
  const c2 = out(b);
  const n = (v: number) => Math.round(v * 10) / 10;
  return `M${n(a.x)} ${n(a.y)} C ${n(c1.x)} ${n(c1.y)}, ${n(c2.x)} ${n(c2.y)}, ${n(b.x)} ${n(b.y)}`;
}

/** The link between two tiles, in either direction. */
export const linkBetween = (links: Link[], one: string, other: string) =>
  links.find((l) => (l.from === one && l.to === other) || (l.from === other && l.to === one));
