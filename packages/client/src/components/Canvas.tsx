import type { InlayDetail, Tile } from "@inlay/shared";
import { useMemo, useState } from "react";
import { ClusterGradeContext, type ClusterGrades } from "../hooks/useClusterGrade";
import type { DeckSettings } from "../utils/grade";
import { boundsOf, relativeTo, type Rect } from "../utils/layout";
import { TileCard } from "./TileCard";

/** Cluster padding (spec 01: 24) and the room around the scene on the canvas. */
const CLUSTER_PADDING = 24;
const CANVAS_MARGIN = { x: 78, y: 152 };
/** The cluster label sits this far above its bed. */
const LABEL_OFFSET = 34;

const position = ({ x, y, w, h }: Rect) => ({ left: x, top: y, width: w, height: h });

/**
 * Draws clusters and tiles at their saved positions (canvas pixels) on the dot-grid ground.
 * Pan and fit come later.
 */
export function Canvas({ detail }: { detail: InlayDetail }) {
  const scene = boundsOf(detail.tiles, CLUSTER_PADDING);
  const origin: Rect = {
    x: scene.x - CANVAS_MARGIN.x,
    y: scene.y - CANVAS_MARGIN.y,
    w: scene.w + CANVAS_MARGIN.x * 2,
    h: scene.h + CANVAS_MARGIN.y + 120,
  };
  const floating = detail.tiles.filter((t) => t.clusterId === null);
  const grades = useDeckGrades(detail.tiles);

  return (
    <ClusterGradeContext value={grades}>
      <div className="canvas-viewport" data-testid="canvas-ground">
        <div className="canvas" style={{ width: origin.w, height: origin.h }}>
          {detail.clusters.map((cluster) => {
            const tiles = detail.tiles.filter((t) => t.clusterId === cluster.id);
            if (tiles.length === 0) return null;
            const bed = relativeTo(boundsOf(tiles, CLUSTER_PADDING), origin);
            return (
              <div key={cluster.id}>
                <div
                  className="cluster-label"
                  data-testid="cluster-label"
                  style={{ left: bed.x, top: bed.y - LABEL_OFFSET }}
                >
                  <Grip />
                  <span className="cluster-name">{cluster.name}</span>
                  <span className="tag tag-ink">{tiles.length} tiles</span>
                </div>
                <section
                  role="group"
                  aria-label={cluster.name}
                  className="cluster"
                  style={position(bed)}
                >
                  {tiles.map((tile) => (
                    <PlacedTile
                      key={tile.id}
                      tile={tile}
                      origin={{ ...origin, x: origin.x + bed.x, y: origin.y + bed.y }}
                    />
                  ))}
                </section>
              </div>
            );
          })}
          {floating.map((tile) => (
            <PlacedTile key={tile.id} tile={tile} origin={origin} />
          ))}
        </div>
      </div>
    </ClusterGradeContext>
  );
}

/**
 * Live deck settings per cluster, starting from each cluster's deck tile.
 * Local to the session: moving a slider re-grades the plates but isn't saved yet.
 */
function useDeckGrades(tiles: Tile[]): ClusterGrades {
  const [overrides, setOverrides] = useState<Record<string, Partial<DeckSettings>>>({});
  return useMemo(() => {
    const decks = new Map<string, DeckSettings>();
    for (const t of tiles) if (t.kind === "deck" && t.clusterId) decks.set(t.clusterId, t.content);
    return {
      get: (clusterId) => {
        const base = decks.get(clusterId);
        return base && { ...base, ...overrides[clusterId] };
      },
      update: (clusterId, patch) =>
        setOverrides((all) => ({ ...all, [clusterId]: { ...all[clusterId], ...patch } })),
    };
  }, [tiles, overrides]);
}

function PlacedTile({ tile, origin }: { tile: Tile; origin: Rect }) {
  return <TileCard tile={tile} style={position(relativeTo(tile, origin))} />;
}

/** The six-dot drag grip on a cluster label. */
function Grip() {
  return (
    <span className="grip" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} />
      ))}
    </span>
  );
}
