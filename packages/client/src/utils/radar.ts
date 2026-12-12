import type { Camera, Size } from "./camera";
import { boundsOf, type Rect } from "./layout";

/** The canvas rect a camera shows in a viewport of this size. */
export function viewOf(camera: Camera, viewport: Size): Rect {
  return {
    x: -camera.tx / camera.zoom,
    y: -camera.ty / camera.zoom,
    w: viewport.width / camera.zoom,
    h: viewport.height / camera.zoom,
  };
}

/** Maps canvas space into a radar box and back. */
export type RadarFrame = {
  scale: number;
  /** A canvas rect in radar pixels. */
  toRadar: (r: Rect) => Rect;
  /** A radar point in canvas pixels. */
  toCanvas: (p: { x: number; y: number }) => { x: number; y: number };
};

/**
 * Fits the scene and the current view (so "you" are always on the map) into a box,
 * centred, with a margin inside its edges.
 */
export function radarFrame(scene: Rect, view: Rect, box: Size, margin: number): RadarFrame {
  const all = boundsOf(scene.w > 0 ? [scene, view] : [view]);
  const scale = Math.min(
    (box.width - margin * 2) / Math.max(all.w, 1),
    (box.height - margin * 2) / Math.max(all.h, 1),
  );
  const ox = (box.width - all.w * scale) / 2 - all.x * scale;
  const oy = (box.height - all.h * scale) / 2 - all.y * scale;
  return {
    scale,
    toRadar: (r) => ({ x: ox + r.x * scale, y: oy + r.y * scale, w: r.w * scale, h: r.h * scale }),
    toCanvas: (p) => ({ x: (p.x - ox) / scale, y: (p.y - oy) / scale }),
  };
}

/** A job id encodes its tile: `job-<tileId>-<startedAt base36>-<ok|fail>`. */
export function jobTile(jobId: string): { tileId: string; startedAt: number } | null {
  const m = /^job-(.+)-([0-9a-z]+)-(?:ok|fail)$/.exec(jobId);
  return m ? { tileId: m[1]!, startedAt: parseInt(m[2]!, 36) } : null;
}

/** "1 cluster · 6 tiles", as the radar's header counts them. */
export function countLabel(clusters: number, tiles: number): string {
  const n = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  return `${n(clusters, "cluster")} · ${n(tiles, "tile")}`;
}
