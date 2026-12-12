import type { Size } from "./camera";
import type { Rect } from "./layout";

export type Side = "north" | "east" | "south" | "west";

/** Where a marker for an off-screen rect sits on the screen edge, and how far away it is. */
export type EdgeMarker = {
  id: string;
  side: Side;
  /** The marker's anchor in window pixels: its centre along the edge. */
  x: number;
  y: number;
  /** Canvas pixels from the view's edge to the rect's nearest edge, rounded to tens. */
  distance: number;
};

/** The band along each edge that markers keep inside (clear of the chrome). */
export type EdgeInsets = { top: number; right: number; bottom: number; left: number };

/** Markers this close along one edge are pushed apart. */
const SPACING = { side: 56, top: 40 };

/**
 * Edge markers for the rects wholly outside the view (spec 03 and 10). Each sits on
 * the edge where a ray from the view's centre to the rect's centre leaves the screen,
 * clamped inside the insets, and markers sharing an edge are spaced apart.
 */
export function edgeMarkers(
  rects: { id: string; rect: Rect }[],
  view: Rect,
  viewport: Size,
  insets: EdgeInsets,
): EdgeMarker[] {
  const scale = viewport.width / view.w;
  const cx = viewport.width / 2;
  const cy = viewport.height / 2;
  const box = {
    left: insets.left,
    right: viewport.width - insets.right,
    top: insets.top,
    bottom: viewport.height - insets.bottom,
  };
  const markers: EdgeMarker[] = [];
  for (const { id, rect } of rects) {
    const gapX = Math.max(view.x - (rect.x + rect.w), rect.x - (view.x + view.w), 0);
    const gapY = Math.max(view.y - (rect.y + rect.h), rect.y - (view.y + view.h), 0);
    if (gapX === 0 && gapY === 0) continue;
    // The rect's centre, in window pixels (far outside the window).
    const dx = (rect.x + rect.w / 2 - view.x) * scale - cx;
    const dy = (rect.y + rect.h / 2 - view.y) * scale - cy;
    // Which edge the ray leaves through: compare its slope with the box's.
    const tx = dx === 0 ? Infinity : (dx > 0 ? box.right - cx : cx - box.left) / Math.abs(dx);
    const ty = dy === 0 ? Infinity : (dy > 0 ? box.bottom - cy : cy - box.top) / Math.abs(dy);
    const t = Math.min(tx, ty);
    const side: Side = tx < ty ? (dx > 0 ? "east" : "west") : dy > 0 ? "south" : "north";
    markers.push({
      id,
      side,
      x: clamp(cx + dx * t, box.left, box.right),
      y: clamp(cy + dy * t, box.top, box.bottom),
      distance: Math.round(Math.hypot(gapX, gapY) / 10) * 10,
    });
  }
  return spread(markers, box);
}

/** Pushes markers on the same edge apart so they don't overlap. */
function spread(markers: EdgeMarker[], box: Record<keyof EdgeInsets, number>): EdgeMarker[] {
  for (const side of ["north", "east", "south", "west"] as const) {
    const along = side === "east" || side === "west" ? "y" : "x";
    const gap = along === "y" ? SPACING.side : SPACING.top;
    const max = along === "y" ? box.bottom : box.right;
    const row = markers.filter((m) => m.side === side).sort((a, b) => a[along] - b[along]);
    for (let i = 1; i < row.length; i++)
      row[i]![along] = Math.max(row[i]![along], row[i - 1]![along] + gap);
    // If that ran past the end, pull back from there.
    for (let i = row.length - 1; i >= 0; i--) {
      const limit = i === row.length - 1 ? max : row[i + 1]![along] - gap;
      row[i]![along] = Math.min(row[i]![along], limit);
    }
  }
  return markers;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** "1400px east", as the design's side markers read. */
export const distanceLabel = (m: EdgeMarker) => `${m.distance}px ${m.side}`;
