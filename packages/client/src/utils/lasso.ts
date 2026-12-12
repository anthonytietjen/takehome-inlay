import type { Rect } from "./layout";

type Point = { x: number; y: number };

/** Whether a point is inside a closed loop (even-odd rule). */
export function insideLoop(p: Point, loop: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i]!;
    const b = loop[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x)
      inside = !inside;
  }
  return inside;
}

/** The rects a lasso takes: those whose centre the loop encloses. */
export function lassoed<T extends Rect & { id: string }>(rects: T[], loop: Point[]): T[] {
  if (loop.length < 3) return [];
  return rects.filter((r) => insideLoop({ x: r.x + r.w / 2, y: r.y + r.h / 2 }, loop));
}

/** An SVG path through a lasso's points, closed. */
export const loopPath = (loop: Point[]) =>
  loop.length === 0 ? "" : `M${loop.map((p) => `${p.x} ${p.y}`).join(" L")} Z`;

/** "3 tiles", or the tile's title when there's one. */
export const selectionName = (titles: string[]) =>
  titles.length === 1 ? titles[0]! : `${titles.length} tiles`;
