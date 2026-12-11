import type { Tile } from "@inlay/shared";
import type { CSSProperties } from "react";
import { useGeneration } from "../hooks/useGeneration";
import { STATUS_LABELS } from "../utils/tileLabels";

type ImageTileData = Extract<Tile, { kind: "image" }>;

/**
 * An image tile, full-bleed like the design: title and status pill over the image.
 * "Make it" starts a generation; the tile follows the job live:
 * Queued, Refining with %, then Resting with the image, or Needs You with Retry.
 */
export function ImageTile({ tile, style }: { tile: ImageTileData; style?: CSSProperties }) {
  const { job, error, isStarting, generate } = useGeneration(tile.id);

  const failure = error?.message ?? (job?.status === "failed" ? job.error : undefined);
  const running =
    !failure && (isStarting || job?.status === "queued" || job?.status === "refining");
  const imageUrl = job?.status === "done" ? job.imageUrl : tile.content.imageUrl;

  let pill = "Resting";
  if (failure) pill = "Needs you";
  else if (job?.status === "refining") pill = `Refining ${job.progress}%`;
  else if (running) pill = "Queued";
  else if (!job) pill = STATUS_LABELS[tile.status];

  const classes = [
    "tile",
    "tile-image-kind",
    failure && "tile-needs-you",
    job?.status === "done" && "tile-locked",
  ];

  return (
    <article
      className={classes.filter(Boolean).join(" ")}
      aria-label={tile.title}
      style={style}
      // Replays the lock flash for each finished job.
      key={job?.status === "done" ? job.id : undefined}
    >
      <div className={running ? "tile-media tile-media-pending" : "tile-media"}>
        {imageUrl && (
          <img
            src={imageUrl}
            alt={tile.content.prompt}
            style={
              job?.status === "refining"
                ? { filter: `blur(${Math.round((100 - job.progress) / 8)}px)` }
                : undefined
            }
          />
        )}
        {!imageUrl && !running && !failure && (
          <span className="data muted">{tile.content.aspectRatio}</span>
        )}
      </div>

      <span className="label tile-kind">Image</span>

      {failure ? (
        <div className="tile-failure">
          <p className="body">{failure}</p>
          <button type="button" className="button button-small" onClick={generate}>
            Retry
          </button>
          <p className="label">Prompt & variation key kept</p>
        </div>
      ) : (
        !running && (
          <button type="button" className="button button-small tile-action" onClick={generate}>
            Make it
          </button>
        )
      )}

      <footer className="tile-overlay">
        <h3 className="tile-title">{tile.title}</h3>
        <span className={failure ? "pill pill-signal" : "pill"}>{pill}</span>
      </footer>

      {job?.status === "refining" && !failure && (
        <div
          className="tile-progress"
          role="progressbar"
          aria-label="Generation progress"
          aria-valuenow={job.progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div style={{ width: `${job.progress}%` }} />
        </div>
      )}
    </article>
  );
}
