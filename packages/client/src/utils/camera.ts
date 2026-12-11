import type { Rect } from "./layout";

/** Screen position of the canvas origin (tx, ty) and the zoom. screen = canvas * zoom + t. */
export type Camera = { tx: number; ty: number; zoom: number };
export type Size = { width: number; height: number };
export type Insets = { top: number; right: number; bottom: number; left: number };

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 2;
/** The demo's zoom presets (spec 08): 100%, 60%, 35%. */
export const ZOOM_PRESETS = [1, 0.6, 0.35] as const;

export type ZoomTier = "Interactive" | "Read-only" | "Blueprint";

/** Spec 08: above 60% tiles are interactive, 60 to 35% read-only, 35% and below a blueprint. */
export function tierOf(zoom: number): ZoomTier {
  if (zoom > 0.6 + 1e-6) return "Interactive";
  if (zoom > 0.35 + 1e-6) return "Read-only";
  return "Blueprint";
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const clampZoom = (zoom: number) => clamp(zoom, MIN_ZOOM, MAX_ZOOM);

/** Fits the scene inside the viewport (minus the chrome), centred, never above 100%. */
export function fitCamera(scene: Rect, viewport: Size, insets: Insets): Camera {
  const availW = Math.max(1, viewport.width - insets.left - insets.right);
  const availH = Math.max(1, viewport.height - insets.top - insets.bottom);
  const zoom = clampZoom(Math.min(1, availW / scene.w, availH / scene.h));
  return {
    zoom,
    tx: insets.left + (availW - scene.w * zoom) / 2 - scene.x * zoom,
    ty: insets.top + (availH - scene.h * zoom) / 2 - scene.y * zoom,
  };
}

/** Zooms to `zoom` while keeping the canvas point under `at` (screen pixels) still. */
export function zoomAt(camera: Camera, zoom: number, at: { x: number; y: number }): Camera {
  const next = clampZoom(zoom);
  const k = next / camera.zoom;
  return { zoom: next, tx: at.x - (at.x - camera.tx) * k, ty: at.y - (at.y - camera.ty) * k };
}

export function panBy(camera: Camera, dx: number, dy: number): Camera {
  return { ...camera, tx: camera.tx + dx, ty: camera.ty + dy };
}

/**
 * The zoom button's next preset: a zoom between presets first snaps to its own
 * tier's preset, then the button cycles 100% → 60% → 35% → 100%.
 */
export function nextPreset(zoom: number): number {
  const exact = ZOOM_PRESETS.findIndex((p) => Math.abs(p - zoom) < 1e-3);
  if (exact >= 0) return ZOOM_PRESETS[(exact + 1) % ZOOM_PRESETS.length];
  return ZOOM_PRESETS[["Interactive", "Read-only", "Blueprint"].indexOf(tierOf(zoom))];
}

/** The canvas point at the centre of the viewport, for the readout. */
export function centreOf(camera: Camera, viewport: Size) {
  return {
    x: Math.round((viewport.width / 2 - camera.tx) / camera.zoom),
    y: Math.round((viewport.height / 2 - camera.ty) / camera.zoom),
  };
}
