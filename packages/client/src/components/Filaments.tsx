import type { Link } from "@inlay/shared";
import { useEffect, useRef, useState } from "react";
import { anchorsFor, filamentPath, portsOf, seatOf, type Port } from "../utils/filaments";
import type { Rect } from "../utils/layout";

type Placed = Rect & { id: string };

/** A filament being drawn: from a port to the pointer, or seated on a target tile. */
export type FilamentDraft = {
  from: Placed;
  port: Port;
  to: { x: number; y: number };
  target: Placed | null;
};

/**
 * The filaments (spec 05), drawn in canvas coordinates above the tiles. Each one is a
 * bezier from port to port in `--accent` with a dash drifting along it; the newest
 * runs one bright pulse from source to target. Pointer events pass through.
 */
export function FilamentLayer({
  links,
  tiles,
  draft,
  pulseId,
}: {
  links: Link[];
  tiles: Placed[];
  draft: FilamentDraft | null;
  /** The filament just linked, which runs its pulse. */
  pulseId: string | null;
}) {
  const byId = new Map(tiles.map((t) => [t.id, t]));
  const draftPath = draft
    ? draft.target
      ? (({ a, b }) => filamentPath(a, b))(anchorsFor(draft.from, draft.target))
      : filamentPath(draft.port, draft.to)
    : null;
  return (
    <svg className="filaments" aria-hidden>
      <defs>
        {/* The lit pad: dark at the rims, accent through the middle (spec 05). */}
        <linearGradient id="port-lit-across" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--obs)" />
          <stop offset="0.55" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--obs)" />
        </linearGradient>
        <linearGradient id="port-lit-down" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--obs)" />
          <stop offset="0.55" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--obs)" />
        </linearGradient>
      </defs>
      {links.map((link) => {
        const from = byId.get(link.from);
        const to = byId.get(link.to);
        if (!from || !to) return null;
        const ends = anchorsFor(from, to);
        // The filament ends inside each pad, not at the rim (spec 05, seated).
        const a = seatOf(ends.a);
        const b = seatOf(ends.b);
        const d = filamentPath(a, b);
        return (
          <g key={link.id} data-testid="filament" data-from={link.from} data-to={link.to}>
            <path d={d} className="filament-line" />
            <path d={d} className="filament-flow" pathLength={100} />
            {link.id === pulseId && <path d={d} className="filament-pulse" pathLength={100} />}
            <SeatedPad port={a} />
            <SeatedPad port={b} />
          </g>
        );
      })}
      {draftPath && <path d={draftPath} className="filament-draft" data-testid="filament-draft" />}
    </svg>
  );
}

/** A port with a filament seated in it: the 14 × 34 pad, lit, with its ink core. */
function SeatedPad({ port }: { port: Port }) {
  const across = port.side === "north" || port.side === "south";
  const w = across ? 34 : 14;
  const h = across ? 14 : 34;
  return (
    <>
      <circle cx={port.x} cy={port.y} r={22} className="port-glow" />
      <rect
        x={port.x - w / 2}
        y={port.y - h / 2}
        width={w}
        height={h}
        rx={7}
        className="port-pad"
        fill={`url(#${across ? "port-lit-down" : "port-lit-across"})`}
      />
      <rect
        x={port.x - (across ? 9 : 2)}
        y={port.y - (across ? 2 : 9)}
        width={across ? 18 : 4}
        height={across ? 4 : 18}
        rx={2}
        className="port-core"
      />
    </>
  );
}

/** How near the pointer must come, in canvas pixels, for a port to light (spec 05). */
const APPROACH = 64;

/**
 * The docking ports of the hovered tile (spec 05): recesses milled into the rim at the
 * quarters of each edge, which light when the pointer comes within 64px. Pressing one and dragging draws a filament;
 * release over another tile links them. Pointer only: the keyboard links with L.
 */
export function DockingPorts({
  tile,
  onDrag,
  onDrop,
}: {
  tile: Placed;
  /** The pointer moved while a port is held, in window coordinates. */
  onDrag: (port: Port, at: { x: number; y: number }) => void;
  onDrop: (at: { x: number; y: number }) => void;
}) {
  const held = useRef(false);
  const refs = useRef<(HTMLSpanElement | null)[]>([]);
  const [lit, setLit] = useState<number | null>(null);

  // Light the nearest port once the pointer is within reach of it.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (held.current) return;
      let best: { i: number; d: number } | null = null;
      refs.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        // The pad is 34 canvas pixels long, which gives the zoom.
        const scale = Math.max(r.width, r.height) / 34;
        const d =
          Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) /
          scale;
        if (d <= APPROACH && (!best || d < best.d)) best = { i, d };
      });
      setLit(best ? (best as { i: number }).i : null);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  return (
    <>
      {portsOf(tile).map((port, i) => (
        <span
          key={`${port.side}-${port.x}-${port.y}`}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className={`port port-${port.side}`}
          data-port-for={tile.id}
          data-side={port.side}
          data-lit={lit === i ? "true" : undefined}
          title="Drag to link"
          style={{ left: port.x, top: port.y }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            held.current = true;
            onDrag(port, { x: e.clientX, y: e.clientY });
          }}
          onPointerMove={(e) => {
            if (held.current) onDrag(port, { x: e.clientX, y: e.clientY });
          }}
          onPointerUp={(e) => {
            if (!held.current) return;
            held.current = false;
            onDrop({ x: e.clientX, y: e.clientY });
          }}
        />
      ))}
    </>
  );
}
