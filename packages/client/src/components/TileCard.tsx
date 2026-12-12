import type { Tile } from "@inlay/shared";
import type { CSSProperties } from "react";
import { KIND_LABELS, STATUS_LABELS } from "../utils/tileLabels";
import { DeckTile } from "./DeckTile";
import { ImageTile } from "./ImageTile";
import { NewPill, TileStatus } from "./TileStatus";
import { useIsSelected } from "../hooks/useSelection";

/** One tile, drawn at its position. The body depends on the tile's kind. */
export function TileCard({ tile, style }: { tile: Tile; style?: CSSProperties }) {
  // Image tiles generate, so they have their own component.
  if (tile.kind === "image") return <ImageTile tile={tile} style={style} />;
  // Deck tiles hold live controls, so they have their own component too.
  if (tile.kind === "deck") return <DeckTile tile={tile} style={style} />;
  return <PlainTile tile={tile} style={style} />;
}

/** A thought or mood tile. */
function PlainTile({
  tile,
  style,
}: {
  tile: Extract<Tile, { kind: "thought" | "mood" }>;
  style?: CSSProperties;
}) {
  const selected = useIsSelected(tile.id);
  return (
    <article
      className="tile"
      aria-label={tile.title}
      aria-roledescription={`${KIND_LABELS[tile.kind]} tile`}
      data-tile-id={tile.id}
      data-selected={selected || undefined}
      tabIndex={0}
      style={style}
    >
      <header className="tile-head">
        <h3 className="tile-title">{tile.title}</h3>
        <NewPill tileId={tile.id} />
        {selected ? (
          <TileStatus label="Selected" tone="selected" />
        ) : tile.kind === "mood" ? (
          <TileStatus label={tile.content.label} tone="ink" />
        ) : (
          <TileStatus label={STATUS_LABELS[tile.status]} />
        )}
      </header>
      <TileBody tile={tile} />
    </article>
  );
}

function TileBody({ tile }: { tile: Extract<Tile, { kind: "thought" | "mood" }> }) {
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
  }
}

function Pin({ url }: { url: string | null | undefined }) {
  return url ? <img className="pin" src={url} alt="" /> : <span className="pin" />;
}
