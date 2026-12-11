import type { InlayDetail, Tile } from "@inlay/shared";
import { useMemo, useRef, useState, type CSSProperties } from "react";
import { useCamera } from "../hooks/useCamera";
import { ClusterGradeContext, type ClusterGrades } from "../hooks/useClusterGrade";
import type { DeckSettings } from "../utils/grade";
import { tierOf } from "../utils/camera";
import { boundsOf, relativeTo, type Rect } from "../utils/layout";
import { CameraReadout } from "./CameraReadout";
import { TileCard } from "./TileCard";

/** Cluster padding (spec 01: 24). */
const CLUSTER_PADDING = 24;
/** The cluster label sits this far above its bed. */
const LABEL_OFFSET = 34;
/** The dot grid's spacing at 100% (spec 03: 30px). */
const GRID = 30;

const position = ({ x, y, w, h }: Rect) => ({ left: x, top: y, width: w, height: h });

/**
 * Draws clusters and tiles at their saved positions (canvas pixels) on the dot-grid
 * ground, through a camera that fits the scene on load and then pans and zooms
 * (see useCamera). The readout below shows where you are.
 */
export function Canvas({ detail }: { detail: InlayDetail }) {
  const scene = useMemo(() => {
    const bounds = boundsOf(detail.tiles, CLUSTER_PADDING);
    return { ...bounds, y: bounds.y - LABEL_OFFSET, h: bounds.h + LABEL_OFFSET };
  }, [detail.tiles]);
  const floating = detail.tiles.filter((t) => t.clusterId === null);
  const grades = useDeckGrades(detail.tiles);
  const viewportRef = useRef<HTMLDivElement>(null);
  const { camera, fit, cycleZoom, handlers } = useCamera(viewportRef, scene);
  const tier = camera ? tierOf(camera.zoom) : "Interactive";

  return (
    <ClusterGradeContext value={grades}>
      <div
        ref={viewportRef}
        className="canvas-viewport"
        data-testid="canvas-ground"
        data-tier={tier}
        role="region"
        aria-label="Canvas. Drag or use the arrow keys to pan, plus and minus to zoom."
        tabIndex={0}
        style={
          camera
            ? {
                backgroundPosition: `${camera.tx}px ${camera.ty}px`,
                backgroundSize: `${GRID * camera.zoom}px ${GRID * camera.zoom}px`,
              }
            : undefined
        }
        {...handlers}
      >
        <div
          className="canvas"
          style={
            camera
              ? ({
                  transform: `translate(${camera.tx}px, ${camera.ty}px) scale(${camera.zoom})`,
                  "--zoom": camera.zoom,
                } as CSSProperties)
              : { visibility: "hidden" }
          }
        >
          {detail.clusters.map((cluster) => {
            const tiles = detail.tiles.filter((t) => t.clusterId === cluster.id);
            if (tiles.length === 0) return null;
            const bed = boundsOf(tiles, CLUSTER_PADDING);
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
                    <PlacedTile key={tile.id} tile={tile} origin={bed} />
                  ))}
                </section>
              </div>
            );
          })}
          {floating.map((tile) => (
            <PlacedTile key={tile.id} tile={tile} origin={{ x: 0, y: 0, w: 0, h: 0 }} />
          ))}
        </div>
      </div>
      {camera && (
        <CameraReadout
          camera={camera}
          viewport={viewportRef}
          onCycleZoom={cycleZoom}
          onReset={fit}
        />
      )}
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
