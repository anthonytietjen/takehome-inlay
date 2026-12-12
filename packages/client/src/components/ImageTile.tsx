import type { Tile } from "@inlay/shared";
import { useEffect, type CSSProperties } from "react";
import { useControlsFrozen } from "../hooks/useCanvasTier";
import { useClusterGrade } from "../hooks/useClusterGrade";
import { isPending, useAutostart } from "../hooks/useLaidTiles";
import { useGeneration } from "../hooks/useGeneration";
import { gradeFilter, gradeOverlays } from "../utils/grade";
import { STATUS_LABELS } from "../utils/tileLabels";
import { NewPill, TileStatus } from "./TileStatus";
import { useIsSelected } from "../hooks/useSelection";

type ImageTileData = Extract<Tile, { kind: "image" }>;

/** Tiles at least this tall get the full anatomy: prompt, chips and actions. */
const LARGE_TILE_HEIGHT = 300;
/** Style chips shown before the "+N" overflow count. */
const VISIBLE_CHIPS = 2;

/**
 * An image tile (spec 02 and 03): header with title and status, the image plate,
 * and its controls. Vary (or Make it, before the first image) starts a generation,
 * and the tile follows the job live: Queued, Refining with %, then Resting with the
 * image, or Needs You with the cause and Retry. Plates in a cluster take the
 * cluster deck's live grade.
 */
export function ImageTile({ tile, style }: { tile: ImageTileData; style?: CSSProperties }) {
  const { job, error, isStarting, generate } = useGeneration(tile.id);
  const { settings: grade } = useClusterGrade(tile.clusterId);
  const frozen = useControlsFrozen();
  const selected = useIsSelected(tile.id);
  const takeAutostart = useAutostart();

  // A starter's first plate starts generating as it appears (spec 07).
  useEffect(() => {
    if (takeAutostart(tile.id)) generate();
  }, [takeAutostart, tile.id, generate]);

  const failure = error?.message ?? (job?.status === "failed" ? job.error : undefined);
  const running =
    !failure && (isStarting || job?.status === "queued" || job?.status === "refining");
  const refining = !failure && job?.status === "refining" ? job.progress : null;
  const imageUrl = job?.status === "done" ? job.imageUrl : tile.content.imageUrl;
  const floating = tile.clusterId === null;
  const large = tile.h >= LARGE_TILE_HEIGHT;
  const { aspectRatio, variationKey, prompt, chips } = tile.content;

  const filters = [
    grade && gradeFilter(grade),
    refining !== null && `blur(${Math.round((100 - refining) / 8)}px)`,
  ].filter(Boolean);
  const overlays = grade && gradeOverlays(grade);

  // A tile still waiting for the api to confirm it can't be generated yet.
  const action = !running && !failure && !isPending(tile) && (
    <button type="button" className="chip-button" onClick={generate}>
      {imageUrl ? "Vary" : "Make it"}
    </button>
  );

  const classes = [
    "tile",
    "image-tile",
    floating && "image-tile-floating",
    failure && "tile-needs-you",
    job?.status === "done" && "tile-locked",
  ];

  return (
    <article
      className={classes.filter(Boolean).join(" ")}
      aria-label={tile.title}
      aria-roledescription="Image tile"
      data-tile-id={tile.id}
      data-selected={selected || undefined}
      tabIndex={0}
      style={style}
      // Replays the lock flash for each finished job.
      key={job?.status === "done" ? job.id : undefined}
    >
      <header className="tile-head">
        <h3 className="tile-title">{tile.title}</h3>
        <NewPill tileId={tile.id} />
        {failure ? (
          <TileStatus label="Needs you" tone="signal" />
        ) : refining !== null ? (
          <TileStatus label="Refining" tone="accent" pulse />
        ) : running ? (
          <TileStatus label="Queued" tone="ink" pulse />
        ) : selected ? (
          <TileStatus label="Selected" tone="selected" />
        ) : (
          <TileStatus label={job ? "Resting" : STATUS_LABELS[tile.status]} />
        )}
      </header>

      <div className={running ? "plate plate-pending" : "plate"} data-testid="plate">
        {imageUrl && (
          <img
            src={imageUrl}
            alt={prompt || tile.title}
            data-testid="plate-image"
            style={filters.length ? { filter: filters.join(" ") } : undefined}
          />
        )}
        {imageUrl && overlays && (
          <>
            <span className="plate-grain" style={{ opacity: overlays.grain }} aria-hidden />
            <span className="plate-mist" style={{ opacity: overlays.mist }} aria-hidden />
          </>
        )}
        {!imageUrl && !running && !failure && (
          <span className="mono-label muted">{aspectRatio}</span>
        )}
        {imageUrl && <span className="plate-scrim" aria-hidden />}

        {refining !== null && (
          <>
            <span className="scan-beam" data-testid="scan-beam" aria-hidden />
            <div className="plate-progress">
              <span
                className="progress"
                role="progressbar"
                aria-label="Generation progress"
                aria-valuenow={refining}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span style={{ width: `${refining}%` }} />
              </span>
              <span className="mono-label accent">Refining {refining}%</span>
            </div>
          </>
        )}

        {failure && (
          <div className="plate-failure" inert={frozen}>
            <p className="caption">{failure}</p>
            <button type="button" className="chip-button chip-button-primary" onClick={generate}>
              Retry
            </button>
          </div>
        )}
      </div>

      {large ? (
        <div className="image-controls" inert={frozen}>
          {prompt && <p className="prompt caption">{prompt}</p>}
          <div className="chips">
            {chips.slice(0, VISIBLE_CHIPS).map((chip) => (
              <span key={chip} className="chip">
                {chip}
              </span>
            ))}
            {chips.length > VISIBLE_CHIPS && (
              <span className="chip muted">+{chips.length - VISIBLE_CHIPS}</span>
            )}
          </div>
          <div className="actions">
            {action || <span className="chip-button chip-button-placeholder" aria-hidden />}
            <button type="button" className="chip-button" disabled title="Not in this build">
              Upscale
            </button>
            <button type="button" className="chip-button" disabled title="Not in this build">
              Fork
            </button>
          </div>
          <div className="tile-foot mono-label muted">
            <span>{failure ? "Prompt & variation key kept" : aspectRatio}</span>
            <span className="push-right">Variation key {variationKey}</span>
          </div>
        </div>
      ) : (
        <footer className="tile-foot image-foot" inert={frozen}>
          <span className="mono-label muted">
            {failure
              ? "Prompt & variation key kept"
              : floating
                ? "Floating: not joined"
                : `${aspectRatio} · Variation key ${variationKey}`}
          </span>
          {action}
        </footer>
      )}
    </article>
  );
}
