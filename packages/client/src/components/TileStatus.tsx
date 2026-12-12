import { useIsLaid } from "../hooks/useLaidTiles";

/**
 * The status in a tile header. At rest it is a plain mono label in ink-2;
 * states that need attention become a pill on --veil, with the hue on the text only
 * (accent for refining, signal for needs you). Selected is the plain label in ink.
 */
export function TileStatus({
  label,
  tone = "rest",
  pulse = false,
}: {
  label: string;
  tone?: "rest" | "selected" | "ink" | "accent" | "signal";
  pulse?: boolean;
}) {
  if (tone === "rest") return <span className="status">{label}</span>;
  if (tone === "selected") return <span className="status status-selected">{label}</span>;
  return (
    <span className={`tag tag-${tone}`}>
      {pulse && <span className="tag-dot" aria-hidden />}
      {label}
    </span>
  );
}

/** The New pill on a tile laid from the radial menu (spec 03). */
export function NewPill({ tileId }: { tileId: string }) {
  return useIsLaid(tileId) ? <span className="tag tag-accent">New</span> : null;
}
