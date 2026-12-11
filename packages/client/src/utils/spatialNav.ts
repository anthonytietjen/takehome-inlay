import type { Rect } from "./layout";

export type Direction = "left" | "right" | "up" | "down";

export const ARROW_DIRECTIONS: Record<string, Direction> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};

type Span = [start: number, end: number];

/** Lexicographic: misalignment first, then distance, then how well the edges line up. */
const isBetter = (a: number[], b: number[]) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
};

const gapBetween = (a: Span, b: Span) => Math.max(0, Math.max(a[0], b[0]) - Math.min(a[1], b[1]));

/**
 * The tile to move to from `from` in `direction`, like a spreadsheet or a desktop:
 * only tiles wholly past the current one's edge count. The nearest wins, preferring
 * tiles that line up on the other axis, then the one whose start aligns best.
 */
export function nextInDirection<T extends Rect & { id: string }>(
  tiles: T[],
  from: T,
  direction: Direction,
): T | undefined {
  const horizontal = direction === "left" || direction === "right";
  const forward = direction === "right" || direction === "down";
  const along = (r: Rect): Span => (horizontal ? [r.x, r.x + r.w] : [r.y, r.y + r.h]);
  const across = (r: Rect): Span => (horizontal ? [r.y, r.y + r.h] : [r.x, r.x + r.w]);

  const [start, end] = along(from);
  let best: { tile: T; score: [number, number, number] } | undefined;
  for (const tile of tiles) {
    if (tile.id === from.id) continue;
    const [s, e] = along(tile);
    const gap = forward ? s - end : start - e;
    if (gap < 0) continue;
    const score: [number, number, number] = [
      gapBetween(across(tile), across(from)),
      gap,
      Math.abs(across(tile)[0] - across(from)[0]),
    ];
    if (!best || isBetter(score, best.score)) best = { tile, score };
  }
  return best?.tile;
}
