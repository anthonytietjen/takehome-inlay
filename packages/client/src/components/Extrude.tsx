import type { TileKind } from "@inlay/shared";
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
 * Mouse only: the keyboard extrudes with ⌥ + arrow.
 */
export function ExtrudeBeads({
  tile,
  sides,
  onExtrude,
}: {
  tile: Rect & { id: string };
  sides: Side[];
  onExtrude: (side: Side) => void;
}) {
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
          onClick={() => onExtrude(side)}
        >
          <span aria-hidden />
        </button>
      ))}
    </>
  );
}

/** The ghost tile against the parent's edge, in canvas coordinates (spec 04 frame 02). */
export function ExtrudeGhost({ rect }: { rect: Rect }) {
  return (
    <div
      className="extrude-ghost"
      data-testid="extrude-ghost"
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
    >
      <span className="mono-label">
        {Math.round(rect.w)} × {Math.round(rect.h)}
      </span>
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
