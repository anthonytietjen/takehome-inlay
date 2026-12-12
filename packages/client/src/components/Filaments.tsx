import type { Link } from "@inlay/shared";
import { useRef } from "react";
import { anchorsFor, filamentPath, portsOf, type Port } from "../utils/filaments";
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
      {links.map((link) => {
        const from = byId.get(link.from);
        const to = byId.get(link.to);
        if (!from || !to) return null;
        const { a, b } = anchorsFor(from, to);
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

/** A port with a filament seated in it: the pad, lit. */
function SeatedPad({ port }: { port: Port }) {
  const across = port.side === "north" || port.side === "south";
  const w = across ? 22 : 7;
  const h = across ? 7 : 22;
  return (
    <>
      <circle cx={port.x} cy={port.y} r={16} className="port-glow" />
      <rect
        x={port.x - w / 2}
        y={port.y - h / 2}
        width={w}
        height={h}
        rx={3.5}
        className="port-pad"
      />
    </>
  );
}

/**
 * The docking ports of the hovered tile (spec 05): recesses at the quarters of each
 * edge that light up under the pointer. Pressing one and dragging draws a filament;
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
  return (
    <>
      {portsOf(tile).map((port) => (
        <span
          key={`${port.side}-${port.x}-${port.y}`}
          className={`port port-${port.side}`}
          data-port-for={tile.id}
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
