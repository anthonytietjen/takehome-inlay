import type { InlayDetail, Tile } from "@inlay/shared";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { CanvasTierContext } from "../hooks/useCanvasTier";
import { useCamera } from "../hooks/useCamera";
import { ClusterGradeContext, type ClusterGrades } from "../hooks/useClusterGrade";
import type { DeckSettings } from "../utils/grade";
import { tierOf } from "../utils/camera";
import { boundsOf, relativeTo, type Rect } from "../utils/layout";
import { ARROW_DIRECTIONS, nextInDirection } from "../utils/spatialNav";
import { CameraReadout } from "./CameraReadout";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { TileCard } from "./TileCard";

/** Cluster padding (spec 01: 24). */
const CLUSTER_PADDING = 24;
/** The cluster label sits this far above its bed. */
const LABEL_OFFSET = 34;
/** The dot grid's spacing at 100% (spec 03: 30px). */
const GRID = 30;

const position = ({ x, y, w, h }: Rect) => ({ left: x, top: y, width: w, height: h });

/** What Enter can go into inside a tile. */
const FOCUSABLE = "button:not(:disabled), input:not(:disabled), a[href]";

/** Tiles top to bottom, then left to right, so Tab follows the way the board reads. */
const readingOrder = (tiles: Tile[]) => [...tiles].sort((a, b) => a.y - b.y || a.x - b.x);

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
  const { camera, fit, cycleZoom, handlers, handleKey } = useCamera(viewportRef, scene);
  const tier = camera ? tierOf(camera.zoom) : "Interactive";
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // Keys that work wherever focus is: ? for the shortcuts, and canvas keys
  // when nothing has focus yet (so arrows pan right after the page loads).
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey) return;
      if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
        setShortcutsOpen(true);
        e.preventDefault();
      } else if (document.activeElement === document.body && handleKey(e)) {
        viewportRef.current?.focus({ preventScroll: true });
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleKey]);

  const focusTile = (id: string) =>
    viewportRef.current
      ?.querySelector<HTMLElement>(`[data-tile-id="${CSS.escape(id)}"]`)
      ?.focus({ preventScroll: true });

  // Canvas focused: camera keys. Tile focused: arrows move between tiles, Enter goes
  // in, Esc goes out. Inside a tile: Esc returns to the tile; other keys are the control's.
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (target === e.currentTarget) {
      if (handleKey(e)) e.preventDefault();
      return;
    }
    const tileEl = target.closest<HTMLElement>("[data-tile-id]");
    if (!tileEl) return;
    if (target !== tileEl) {
      if (e.key === "Escape") {
        tileEl.focus({ preventScroll: true });
        e.preventDefault();
      }
      return;
    }
    const direction = ARROW_DIRECTIONS[e.key];
    const from = detail.tiles.find((t) => t.id === tileEl.dataset.tileId);
    if (direction && from) {
      const next = nextInDirection(detail.tiles, from, direction);
      if (next) focusTile(next.id);
    } else if (e.key === "Enter") {
      const first = [...tileEl.querySelectorAll<HTMLElement>(FOCUSABLE)].find(
        (el) => !el.closest("[inert]"),
      );
      first?.focus();
    } else if (e.key === "Escape") {
      viewportRef.current?.focus({ preventScroll: true });
    } else {
      return;
    }
    e.preventDefault();
  };

  return (
    <ClusterGradeContext value={grades}>
      <CanvasTierContext value={tier}>
        <div
          ref={viewportRef}
          className="canvas-viewport"
          data-testid="canvas-ground"
          data-tier={tier}
          role="region"
          aria-label="Canvas. Drag or use the arrow keys to pan, plus and minus to zoom."
          tabIndex={0}
          onKeyDown={onKeyDown}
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
              const tiles = readingOrder(detail.tiles.filter((t) => t.clusterId === cluster.id));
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
            onShowShortcuts={() => setShortcutsOpen(true)}
          />
        )}
        <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      </CanvasTierContext>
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
