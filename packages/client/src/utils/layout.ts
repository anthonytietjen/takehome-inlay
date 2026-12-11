export type Rect = { x: number; y: number; w: number; h: number };

/** The smallest rectangle around all the given rects, grown by `padding` on each side. */
export function boundsOf(rects: Rect[], padding = 0): Rect {
  if (rects.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
  const left = Math.min(...rects.map((r) => r.x));
  const top = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.w));
  const bottom = Math.max(...rects.map((r) => r.y + r.h));
  return {
    x: left - padding,
    y: top - padding,
    w: right - left + padding * 2,
    h: bottom - top + padding * 2,
  };
}

/** Moves a rect into another rect's coordinates (e.g. a tile inside its cluster frame). */
export function relativeTo(rect: Rect, origin: Rect): Rect {
  return { ...rect, x: rect.x - origin.x, y: rect.y - origin.y };
}
