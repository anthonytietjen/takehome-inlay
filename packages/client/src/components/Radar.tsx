import type { Cluster, Tile } from "@inlay/shared";
import { useRef, type PointerEvent } from "react";
import type { Rect } from "../utils/layout";
import { countLabel, radarFrame } from "../utils/radar";

/** The map's drawing area inside the panel (spec 10: 320px panel, 12px margins). */
const MAP = { width: 296, height: 186 };
/** Keep the drawing this far inside the map's edges. */
const MARGIN = 14;

type Marker = "refining" | "failed";

/**
 * Altitude, the radar (spec 10): a minimap of the inlay. Clusters are drawn as their
 * tiles with a label, a refining tile gets an accent dot, a failed one turns signal red
 * with FAILED over it, and YOU marks the view. Pressing or dragging on the map moves
 * the view there; a cluster's label flies to that cluster.
 */
export function Radar({
  tiles,
  clusters,
  scene,
  view,
  markers,
  onCentre,
  onCluster,
}: {
  tiles: Tile[];
  clusters: Cluster[];
  scene: Rect;
  view: Rect;
  markers: ReadonlyMap<string, Marker>;
  onCentre: (point: { x: number; y: number }, instant: boolean) => void;
  onCluster: (cluster: Cluster) => void;
}) {
  const frame = radarFrame(scene, view, MAP, MARGIN);
  const dragging = useRef(false);
  const shown = clusters.filter((c) => tiles.some((t) => t.clusterId === c.id));

  const centre = (e: PointerEvent<HTMLDivElement>, instant: boolean) => {
    const box = e.currentTarget.getBoundingClientRect();
    onCentre(frame.toCanvas({ x: e.clientX - box.left, y: e.clientY - box.top }), instant);
  };

  const you = frame.toRadar(view);
  return (
    <section className="radar" aria-label="Altitude">
      <header className="radar-head">
        <h2 className="radar-title">Altitude</h2>
        <span className="mono-label muted">{countLabel(shown.length, tiles.length)}</span>
      </header>
      <div
        className="radar-map"
        data-testid="radar-map"
        onPointerDown={(e) => {
          if ((e.target as Element).closest("button") || e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          dragging.current = true;
          centre(e, false);
        }}
        onPointerMove={(e) => dragging.current && centre(e, true)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        {tiles.map((t) => {
          const r = frame.toRadar(t);
          const marker = markers.get(t.id);
          return (
            <span
              key={t.id}
              className="radar-tile"
              data-testid="radar-tile"
              data-failed={marker === "failed" || undefined}
              style={place(r)}
            >
              {marker === "refining" && <span className="radar-dot" data-testid="radar-refining" />}
              {marker === "failed" && <span className="radar-label radar-failed">Failed</span>}
            </span>
          );
        })}
        {shown.map((c) => {
          const members = tiles.filter((t) => t.clusterId === c.id);
          const r = frame.toRadar(boundsOfAll(members));
          return (
            <button
              key={c.id}
              type="button"
              className="radar-label radar-cluster"
              aria-label={`Fly to ${c.name}`}
              title={`Fly to ${c.name}`}
              style={{ left: r.x, top: r.y - 13, maxWidth: Math.max(r.w, 72) }}
              onClick={() => onCluster(c)}
            >
              {c.name}
            </button>
          );
        })}
        <span className="radar-you" data-testid="radar-you" style={place(you)} aria-hidden />
        <span
          className="radar-label radar-you-label"
          style={{
            left: clamp(you.x, 0, MAP.width - 30),
            top: clamp(you.y + you.h + 5, 0, MAP.height - 13),
          }}
          aria-hidden
        >
          You
        </span>
      </div>
    </section>
  );
}

const place = (r: Rect) => ({ left: r.x, top: r.y, width: r.w, height: r.h });
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

function boundsOfAll(rects: Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  return {
    x,
    y,
    w: Math.max(...rects.map((r) => r.x + r.w)) - x,
    h: Math.max(...rects.map((r) => r.y + r.h)) - y,
  };
}
