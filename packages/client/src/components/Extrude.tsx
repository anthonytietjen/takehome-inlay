import type { TileKind } from "@inlay/shared";
import { useRef } from "react";
import { useMenuKeys } from "../hooks/useMenuKeys";
import { EXTRUDE_KINDS, type Side } from "../utils/extrude";
import type { Rect } from "../utils/layout";

/** Where each side's bead sits on the parent: the midpoint of that edge. */
const beadAt = ({ x, y, w, h }: Rect, side: Side) =>
  ({
    north: { left: x + w / 2, top: y },
    east: { left: x + w, top: y + h / 2 },
    south: { left: x + w / 2, top: y + h },
    west: { left: x, top: y + h / 2 },
  })[side];

/**
 * The extrude beads (spec 02 and 03): one at the midpoint of each edge with room,
 * shown while a tile is hovered. Drawn in canvas coordinates, inside the camera.
 * A click lays the demo ghost; a press and drag pulls one out (spec 04). Pointer
 * only: the keyboard extrudes with ⌥ + arrow.
 */
export function ExtrudeBeads({
  tile,
  sides,
  onExtrude,
  onDrag,
  onDragEnd,
}: {
  tile: Rect & { id: string };
  sides: Side[];
  onExtrude: (side: Side) => void;
  /** The pointer moved while a bead is held, in window coordinates. */
  onDrag: (side: Side, at: { x: number; y: number }) => void;
  onDragEnd: (side: Side) => void;
}) {
  const press = useRef<{ x: number; y: number; dragging: boolean } | null>(null);
  // The click that ends a drag isn't a click on the bead.
  const dragged = useRef(false);

  return (
    <>
      {sides.map((side) => (
        <button
          key={side}
          type="button"
          className="bead"
          aria-label={`Extrude ${side}`}
          title="Extrude here"
          tabIndex={-1}
          data-bead-for={tile.id}
          style={beadAt(tile, side)}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            press.current = { x: e.clientX, y: e.clientY, dragging: false };
            dragged.current = false;
          }}
          onPointerMove={(e) => {
            const p = press.current;
            if (!p) return;
            if (!p.dragging && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 3) return;
            p.dragging = true;
            onDrag(side, { x: e.clientX, y: e.clientY });
          }}
          onPointerUp={() => {
            const p = press.current;
            press.current = null;
            if (p?.dragging) {
              dragged.current = true;
              onDragEnd(side);
            }
          }}
          onClick={() => {
            if (dragged.current) dragged.current = false;
            else onExtrude(side);
          }}
        >
          <span aria-hidden />
        </button>
      ))}
    </>
  );
}

/**
 * The ghost tile against the parent's edge, in canvas coordinates (spec 04): its live
 * size while pulled, and a small overshoot as it locks.
 */
export function ExtrudeGhost({
  rect,
  label,
  locked,
}: {
  rect: Rect;
  label?: string;
  locked: boolean;
}) {
  return (
    <div
      className={locked ? "extrude-ghost extrude-ghost-locked" : "extrude-ghost"}
      data-testid="extrude-ghost"
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
    >
      <span className="mono-label">{label ?? `${Math.round(rect.w)} × ${Math.round(rect.h)}`}</span>
    </div>
  );
}

/**
 * The archetype pills that ask what the ghost becomes (spec 04 frame 04), at the ghost's
 * centre on screen. Arrow keys move, Enter picks, Esc or a click outside cancels.
 */
export function ExtrudePicker({
  at,
  onPick,
  onClose,
}: {
  /** The ghost's centre, in window coordinates. */
  at: { x: number; y: number };
  onPick: (kind: TileKind, title: string) => void;
  onClose: () => void;
}) {
  const { ref, onKeyDown } = useMenuKeys<HTMLDivElement>(onClose);
  return (
    <div
      className="radial-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        ref={ref}
        className="extrude-picker"
        role="menu"
        aria-label="Choose a kind"
        style={{ left: at.x, top: at.y }}
        onKeyDown={onKeyDown}
      >
        {EXTRUDE_KINDS.map(({ kind, label, title }) => (
          <button
            key={kind}
            type="button"
            role="menuitem"
            className="extrude-pill"
            onClick={() => onPick(kind, title)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
