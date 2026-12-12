import type { Cluster } from "@inlay/shared";
import type { Size } from "../utils/camera";
import type { Rect } from "../utils/layout";
import { distanceLabel, edgeMarkers, type Side } from "../utils/offscreen";

/** Clear of the header, the dock and the readouts. */
const INSETS = { top: 100, right: 24, bottom: 104, left: 24 };
/** Top and bottom markers sit this much further out, against the chrome. */
const OUTSET = 24;

const CHEVRON: Record<Side, { size: [number, number]; d: string }> = {
  east: { size: [14, 20], d: "M3 3L11 10L3 17" },
  west: { size: [14, 20], d: "M11 3L3 10L11 17" },
  north: { size: [20, 14], d: "M3 11L10 3L17 11" },
  south: { size: [20, 14], d: "M3 3L10 11L17 3" },
};

function Chevron({ side }: { side: Side }) {
  const { size, d } = CHEVRON[side];
  return (
    <svg
      width={size[0]}
      height={size[1]}
      viewBox={`0 0 ${size[0]} ${size[1]}`}
      fill="none"
      aria-hidden
    >
      <path
        d={d}
        stroke="var(--accent)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Off-screen markers (spec 03 and 10): a cluster wholly out of view gets a marker on
 * the screen edge toward it, with its distance. At the sides it's the name over
 * "1400PX EAST · 8 TILES" with the chevron outside; at the top and bottom, a compact
 * "NAME · 620PX". Pressing one flies to the cluster.
 */
export function OffscreenMarkers({
  clusters,
  view,
  viewport,
  onFly,
}: {
  /** Each cluster with the rect it covers on the canvas and its tile count. */
  clusters: { cluster: Cluster; rect: Rect; tiles: number }[];
  view: Rect;
  viewport: Size;
  onFly: (cluster: Cluster) => void;
}) {
  if (viewport.width === 0) return null;
  const byId = new Map(clusters.map((c) => [c.cluster.id, c]));
  const markers = edgeMarkers(
    clusters.map((c) => ({ id: c.cluster.id, rect: c.rect })),
    view,
    viewport,
    INSETS,
  );
  return (
    <>
      {markers.map((m) => {
        const { cluster, tiles } = byId.get(m.id)!;
        const across = m.side === "east" || m.side === "west";
        const tileCount = `${tiles} ${tiles === 1 ? "tile" : "tiles"}`;
        const style = across
          ? { left: m.x, top: m.y }
          : { left: m.x, top: m.side === "north" ? m.y - OUTSET : m.y + OUTSET };
        return (
          <button
            key={m.id}
            type="button"
            className="edge-marker"
            data-side={m.side}
            aria-label={`${cluster.name}, ${distanceLabel(m)}, ${tileCount}. Fly there`}
            style={style}
            onClick={() => onFly(cluster)}
          >
            {m.side === "west" && <Chevron side="west" />}
            {m.side === "north" && <Chevron side="north" />}
            {m.side === "south" && <Chevron side="south" />}
            {across ? (
              <span className="edge-marker-text">
                <span className="edge-marker-name">{cluster.name}</span>
                <span className="mono-label muted">
                  {distanceLabel(m)} · {tileCount}
                </span>
              </span>
            ) : (
              <span className="mono-label muted edge-marker-compact">
                {cluster.name} · {m.distance}px
              </span>
            )}
            {m.side === "east" && <Chevron side="east" />}
          </button>
        );
      })}
    </>
  );
}
