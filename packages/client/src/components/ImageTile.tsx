import type { Tile } from "@inlay/shared";
import type { CSSProperties } from "react";
import { useGeneration } from "../hooks/useGeneration";
import { STATUS_LABELS } from "../utils/tileLabels";
import { TileStatus } from "./TileStatus";

type ImageTileData = Extract<Tile, { kind: "image" }>;

/**
 * An image tile (spec 02 and 03): header with title and status, the image plate,
 * and a mono footer. Vary (or Make it, before the first image) starts a generation,
 * and the tile follows the job live: Queued, Refining with %, then Resting with the
 * image, or Needs You with the cause and Retry.
 */
export function ImageTile({ tile, style }: { tile: ImageTileData; style?: CSSProperties }) {
  const { job, error, isStarting, generate } = useGeneration(tile.id);

  const failure = error?.message ?? (job?.status === "failed" ? job.error : undefined);
  const running =
    !failure && (isStarting || job?.status === "queued" || job?.status === "refining");
  const refining = !failure && job?.status === "refining" ? job.progress : null;
  const imageUrl = job?.status === "done" ? job.imageUrl : tile.content.imageUrl;
  const floating = tile.clusterId === null;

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
      style={style}
      // Replays the lock flash for each finished job.
      key={job?.status === "done" ? job.id : undefined}
    >
      <header className="tile-head">
        <h3 className="tile-title">{tile.title}</h3>
        {failure ? (
          <TileStatus label="Needs you" tone="signal" />
        ) : refining !== null ? (
          <TileStatus label="Refining" tone="accent" pulse />
        ) : running ? (
          <TileStatus label="Queued" tone="ink" pulse />
        ) : (
          <TileStatus label={job ? "Resting" : STATUS_LABELS[tile.status]} />
        )}
      </header>

      <div className={running ? "plate plate-pending" : "plate"}>
        {imageUrl && (
          <img
            src={imageUrl}
            alt={tile.content.prompt}
            style={
              refining !== null
                ? { filter: `blur(${Math.round((100 - refining) / 8)}px)` }
                : undefined
            }
          />
        )}
        {!imageUrl && !running && !failure && (
          <span className="mono-label muted">{tile.content.aspectRatio}</span>
        )}
        {imageUrl && <span className="plate-scrim" aria-hidden />}

        {refining !== null && (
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
        )}

        {failure && (
          <div className="plate-failure">
            <p className="caption">{failure}</p>
            <button type="button" className="chip-button chip-button-primary" onClick={generate}>
              Retry
            </button>
          </div>
        )}
      </div>

      <footer className="tile-foot image-foot">
        <span className="mono-label muted">
          {failure
            ? "Prompt & variation key kept"
            : floating
              ? "Floating: not joined"
              : `${tile.content.aspectRatio} · Variation key ${tile.content.variationKey}`}
        </span>
        {!running && !failure && (
          <button type="button" className="chip-button" onClick={generate}>
            {imageUrl ? "Vary" : "Make it"}
          </button>
        )}
      </footer>
    </article>
  );
}
