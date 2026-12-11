import type { InlayDetail, Tile } from "@inlay/shared";
import { boundsOf, relativeTo, type Rect } from "../utils/layout";
import { TileCard } from "./TileCard";

/** Space between a cluster's frame and its tiles, and around the whole canvas. */
const CLUSTER_PADDING = 16;
const CANVAS_MARGIN = 48;

const position = ({ x, y, w, h }: Rect) => ({ left: x, top: y, width: w, height: h });

/**
 * Draws clusters and tiles at their saved positions (canvas pixels).
 * A static layout for now; pan and zoom come with the canvas phase.
 */
export function Canvas({ detail }: { detail: InlayDetail }) {
  const canvas = boundsOf(detail.tiles, CANVAS_MARGIN);
  const floating = detail.tiles.filter((t) => t.clusterId === null);

  return (
    <div className="canvas-scroll">
      <div className="canvas" style={{ width: canvas.w, height: canvas.h }}>
        {detail.clusters.map((cluster) => {
          const tiles = detail.tiles.filter((t) => t.clusterId === cluster.id);
          if (tiles.length === 0) return null;
          const frame = boundsOf(tiles, CLUSTER_PADDING);
          return (
            <section
              key={cluster.id}
              role="group"
              aria-label={cluster.name}
              className="cluster"
              style={position(relativeTo(frame, canvas))}
            >
              <p className="label cluster-name">{cluster.name}</p>
              {tiles.map((tile) => (
                <PlacedTile key={tile.id} tile={tile} origin={frame} />
              ))}
            </section>
          );
        })}
        {floating.map((tile) => (
          <PlacedTile key={tile.id} tile={tile} origin={canvas} />
        ))}
      </div>
    </div>
  );
}

function PlacedTile({ tile, origin }: { tile: Tile; origin: Rect }) {
  return <TileCard tile={tile} style={position(relativeTo(tile, origin))} />;
}
