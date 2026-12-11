import type { Tile, TileStatus } from "@inlay/shared";
import type { CSSProperties } from "react";

const KIND_LABELS: Record<Tile["kind"], string> = {
  image: "Image",
  thought: "Thought",
  mood: "Mood",
  deck: "Deck",
};

const STATUS_LABELS: Record<TileStatus, string> = {
  resting: "Resting",
  queued: "Queued",
  refining: "Refining",
  needs_you: "Needs you",
};

/** One tile, drawn at its position. The body depends on the tile's kind. */
export function TileCard({ tile, style }: { tile: Tile; style?: CSSProperties }) {
  return (
    <article className="tile" aria-label={tile.title} style={style}>
      <header className="tile-header">
        <span className="label">{KIND_LABELS[tile.kind]}</span>
        <span className={tile.status === "needs_you" ? "pill pill-signal" : "pill"}>
          {STATUS_LABELS[tile.status]}
        </span>
      </header>
      <h3 className="tile-title">{tile.title}</h3>
      <TileBody tile={tile} />
    </article>
  );
}

function TileBody({ tile }: { tile: Tile }) {
  switch (tile.kind) {
    case "thought":
      return (
        <ol className="tile-beats">
          {tile.content.beats.map((beat) => (
            <li key={beat}>{beat}</li>
          ))}
        </ol>
      );
    case "image":
      return (
        <>
          <div className="tile-image">
            {tile.content.imageUrl ? (
              <img src={tile.content.imageUrl} alt={tile.content.prompt} />
            ) : (
              <span className="data muted">{tile.content.aspectRatio}</span>
            )}
          </div>
          <p className="data muted tile-clip">{tile.content.prompt}</p>
        </>
      );
    case "mood":
      return (
        <p className="data muted">
          {tile.content.label} · {tile.content.totalPins} pins
        </p>
      );
    case "deck":
      return (
        <dl className="tile-deck">
          {(["drift", "density", "grain", "mist"] as const).map((key) => (
            <div key={key}>
              <dt className="label">{key}</dt>
              <dd className="data">{tile.content[key].toFixed(2)}</dd>
            </div>
          ))}
          <div>
            <dt className="label">grade</dt>
            <dd className="data">{tile.content.grade}</dd>
          </div>
        </dl>
      );
  }
}
