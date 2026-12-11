import type { Tile } from "@inlay/shared";
import type { CSSProperties } from "react";
import { KIND_LABELS, STATUS_LABELS } from "../utils/tileLabels";
import { ImageTile } from "./ImageTile";
import { TileStatus } from "./TileStatus";

/** One tile, drawn at its position. The body depends on the tile's kind. */
export function TileCard({ tile, style }: { tile: Tile; style?: CSSProperties }) {
  // Image tiles generate, so they have their own component.
  if (tile.kind === "image") return <ImageTile tile={tile} style={style} />;

  return (
    <article
      className="tile"
      aria-label={tile.title}
      aria-roledescription={`${KIND_LABELS[tile.kind]} tile`}
      style={style}
    >
      <header className="tile-head">
        <h3 className="tile-title">{tile.title}</h3>
        {tile.kind === "mood" ? (
          <TileStatus label={tile.content.label} tone="ink" />
        ) : (
          <TileStatus label={STATUS_LABELS[tile.status]} />
        )}
      </header>
      <TileBody tile={tile} />
    </article>
  );
}

function TileBody({ tile }: { tile: Exclude<Tile, { kind: "image" }> }) {
  switch (tile.kind) {
    case "thought":
      return (
        <div className="tile-body thought">
          <ul className="beats">
            {tile.content.beats.map((beat) => (
              <li key={beat}>{beat}</li>
            ))}
          </ul>
          <div className="tile-foot">
            <span className="tag tag-rest">{tile.content.beats.length} beats</span>
          </div>
        </div>
      );
    case "mood": {
      const [first, second, ...rest] = tile.content.pins;
      const more = tile.content.totalPins - tile.content.pins.length;
      return (
        <div className="tile-body mood">
          {[first, second].map((pin, i) => (
            <Pin key={i} url={pin?.imageUrl} />
          ))}
          <div className="mood-stack">
            {rest.slice(0, 2).map((pin, i) => (
              <Pin key={i} url={pin.imageUrl} />
            ))}
            {more > 0 && <span className="mood-more mono-label">+{more}</span>}
          </div>
        </div>
      );
    }
    case "deck":
      return (
        <dl className="tile-body deck">
          {(["drift", "density", "grain", "mist"] as const).map((key) => (
            <div key={key}>
              <dt className="mono-label">{key}</dt>
              <dd className="mono-data">{tile.content[key].toFixed(2)}</dd>
            </div>
          ))}
          <div>
            <dt className="mono-label">grade</dt>
            <dd className="mono-data">{tile.content.grade}</dd>
          </div>
        </dl>
      );
  }
}

function Pin({ url }: { url: string | null | undefined }) {
  return url ? <img className="pin" src={url} alt="" /> : <span className="pin" />;
}
