import type { Tile } from "@inlay/shared";
import type { CSSProperties } from "react";
import { KIND_LABELS, STATUS_LABELS } from "../utils/tileLabels";
import { ImageTile } from "./ImageTile";

/** One tile, drawn at its position. The body depends on the tile's kind. */
export function TileCard({ tile, style }: { tile: Tile; style?: CSSProperties }) {
  // Image tiles are full-bleed and can generate, so they have their own component.
  if (tile.kind === "image") return <ImageTile tile={tile} style={style} />;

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

function TileBody({ tile }: { tile: Exclude<Tile, { kind: "image" }> }) {
  switch (tile.kind) {
    case "thought":
      return (
        <ol className="tile-beats">
          {tile.content.beats.map((beat) => (
            <li key={beat}>{beat}</li>
          ))}
        </ol>
      );
    case "mood":
      return (
        <>
          <div className="tile-pins">
            {tile.content.pins.map((pin, i) =>
              pin.imageUrl ? <img key={i} src={pin.imageUrl} alt="" /> : <span key={i} />,
            )}
          </div>
          <p className="data muted">
            {tile.content.label} · {tile.content.totalPins} pins
          </p>
        </>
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
