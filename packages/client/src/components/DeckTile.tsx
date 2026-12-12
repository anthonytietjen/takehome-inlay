import type { Tile } from "@inlay/shared";
import type { CSSProperties } from "react";
import { useControlsFrozen } from "../hooks/useCanvasTier";
import { useClusterGrade } from "../hooks/useClusterGrade";
import { clampUnit, type DeckSettings } from "../utils/grade";
import { STATUS_LABELS } from "../utils/tileLabels";
import { NewPill, TileStatus } from "./TileStatus";
import { useIsSelected } from "../hooks/useSelection";

type DeckTileData = Extract<Tile, { kind: "deck" }>;

const SLIDERS = [
  ["density", "Density"],
  ["grain", "Grain"],
  ["mist", "Mist"],
] as const;

const GRADES: { value: DeckSettings["grade"]; label: string }[] = [
  { value: "sodium", label: "Sodium" },
  { value: "neutral", label: "Neutral" },
  { value: "silver", label: "Silver" },
];

/**
 * The control deck (spec 02): creative drift dial, density, grain and mist sliders,
 * and a grade choice. Moving a control re-grades the cluster's image plates live.
 */
export function DeckTile({ tile, style }: { tile: DeckTileData; style?: CSSProperties }) {
  const { settings: live, update } = useClusterGrade(tile.clusterId);
  const settings = live ?? tile.content;
  const frozen = useControlsFrozen();
  const selected = useIsSelected(tile.id);

  return (
    <article
      className="tile"
      aria-label={tile.title}
      aria-roledescription="Deck tile"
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
        ) : (
          <TileStatus label={STATUS_LABELS[tile.status]} />
        )}
      </header>
      <div className="deck" inert={frozen}>
        <Dial value={settings.drift} />

        <div className="deck-sliders">
          {SLIDERS.map(([key, label]) => (
            <label key={key} className="deck-slider">
              <span className="mono-label muted">{label}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={settings[key]}
                onChange={(e) => update({ [key]: clampUnit(Number(e.target.value)) })}
                style={{ "--fill": `${settings[key] * 100}%` } as CSSProperties}
              />
            </label>
          ))}
        </div>

        <div className="deck-grade">
          <span className="mono-label muted" aria-hidden>
            Grade
          </span>
          <div role="radiogroup" aria-label="Grade" className="segmented">
            {GRADES.map(({ value, label }) => (
              <label key={value} className="segment">
                <input
                  type="radio"
                  name={`grade-${tile.id}`}
                  value={value}
                  checked={settings.grade === value}
                  onChange={() => update({ grade: value })}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}

/** The creative drift dial: a 270° arc track with the value filled in accent. */
function Dial({ value }: { value: number }) {
  const arc = 141; // the visible 270° of a 30px-radius circle
  return (
    <div
      className="dial"
      role="meter"
      aria-label="Creative drift"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={1}
    >
      <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden>
        <circle
          cx="38"
          cy="38"
          r="30"
          fill="none"
          stroke="var(--veil-2)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${arc} 200`}
          transform="rotate(135 38 38)"
        />
        <circle
          cx="38"
          cy="38"
          r="30"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${arc * value} 200`}
          transform="rotate(135 38 38)"
        />
      </svg>
      <span className="dial-value">{value.toFixed(2).replace(/^0/, "")}</span>
      <span className="mono-label muted">Creative drift</span>
    </div>
  );
}
